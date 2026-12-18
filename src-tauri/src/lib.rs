// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use serde::{Deserialize, Serialize};
use sqlx::{
    Row,
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
};
use std::{collections::HashSet, fs::OpenOptions, io::Write, path::Path};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaleLineRequest {
    item_id: i64,
    quantity: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaleRequest {
    items: Vec<SaleLineRequest>,
    discount_amount: f64,
    paid_amount: f64,
    payment_method: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SaleSaveResponse {
    id: i64,
    total_amount: f64,
}

#[tauri::command]
async fn save_sale(
    app: tauri::AppHandle,
    request: SaleRequest,
) -> Result<SaleSaveResponse, String> {
    if request.items.is_empty() {
        return Err("Keranjang penjualan masih kosong.".into());
    }
    if !["Tunai", "Transfer", "QRIS", "Lainnya"].contains(&request.payment_method.as_str()) {
        return Err("Metode pembayaran tidak valid.".into());
    }

    let mut item_ids = HashSet::new();
    for line in &request.items {
        if line.quantity <= 0 {
            return Err("Jumlah barang harus lebih dari 0.".into());
        }
        if !item_ids.insert(line.item_id) {
            return Err("Keranjang berisi barang yang sama lebih dari sekali.".into());
        }
    }

    let database_path = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Lokasi database tidak dapat ditemukan: {error}"))?
        .join("store.db");
    let options = SqliteConnectOptions::new()
        .filename(database_path)
        .create_if_missing(false)
        .foreign_keys(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
        .map_err(|error| format!("Database tidak dapat dibuka: {error}"))?;
    let mut transaction = pool
        .begin()
        .await
        .map_err(|error| format!("Transaksi database tidak dapat dimulai: {error}"))?;

    let mut line_items = Vec::with_capacity(request.items.len());
    let mut subtotal = 0.0_f64;
    for line in &request.items {
        let item = sqlx::query(
            "SELECT name, CAST(sellPrice AS REAL) AS sellPrice, stockQty FROM items WHERE id = ? AND isDeleted = 0",
        )
        .bind(line.item_id)
        .fetch_optional(&mut *transaction)
        .await
        .map_err(|error| format!("Data barang gagal dibaca: {error}"))?
        .ok_or_else(|| format!("Barang dengan ID {} tidak ditemukan.", line.item_id))?;
        let name: String = item
            .try_get("name")
            .map_err(|error| format!("Nama barang gagal dibaca: {error}"))?;
        let unit_price: f64 = item
            .try_get("sellPrice")
            .map_err(|error| format!("Harga jual {name} tidak valid: {error}"))?;
        let stock_qty: i64 = item
            .try_get("stockQty")
            .map_err(|error| format!("Stok {name} tidak valid: {error}"))?;
        if stock_qty < line.quantity {
            return Err(format!(
                "Stok {name} berubah. Tersedia {stock_qty}, diminta {}.",
                line.quantity
            ));
        }

        let line_subtotal = unit_price * line.quantity as f64;
        subtotal += line_subtotal;
        line_items.push((line.item_id, line.quantity, unit_price, line_subtotal));
    }

    if !subtotal.is_finite()
        || !request.discount_amount.is_finite()
        || request.discount_amount < 0.0
        || request.discount_amount > subtotal
    {
        return Err("Nilai diskon tidak valid.".into());
    }
    let total = subtotal - request.discount_amount;
    if !request.paid_amount.is_finite() || request.paid_amount < total {
        return Err("Uang dibayar belum mencukupi total penjualan.".into());
    }
    let change_amount = request.paid_amount - total;

    let sale = sqlx::query(
        "INSERT INTO sales (totalAmount, discountAmount, paidAmount, changeAmount, paymentMethod) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(total)
    .bind(request.discount_amount)
    .bind(request.paid_amount)
    .bind(change_amount)
    .bind(&request.payment_method)
    .execute(&mut *transaction)
    .await
    .map_err(|error| format!("Data penjualan gagal disimpan: {error}"))?;
    let sale_id = sale.last_insert_rowid();

    for (item_id, quantity, unit_price, line_subtotal) in line_items {
        sqlx::query(
            "INSERT INTO sale_items (itemId, quantity, unitPrice, subtotal, saleId) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(item_id)
        .bind(quantity)
        .bind(unit_price)
        .bind(line_subtotal)
        .bind(sale_id)
        .execute(&mut *transaction)
        .await
        .map_err(|error| format!("Detail barang penjualan gagal disimpan: {error}"))?;

        sqlx::query(
            "INSERT INTO stock_movements (itemId, quantity, movementType, reason, note, saleId) VALUES (?, ?, 'out', 'Penjualan', ?, ?)",
        )
        .bind(item_id)
        .bind(quantity)
        .bind(format!("Penjualan #{sale_id}"))
        .bind(sale_id)
        .execute(&mut *transaction)
        .await
        .map_err(|error| format!("Stok gagal diperbarui: {error}"))?;
    }

    sqlx::query(
        "INSERT INTO finance_transactions (saleId, transactionType, amount) VALUES (?, 'income', ?)",
    )
    .bind(sale_id)
    .bind(total)
    .execute(&mut *transaction)
    .await
    .map_err(|error| format!("Transaksi pemasukan gagal disimpan: {error}"))?;

    transaction
        .commit()
        .await
        .map_err(|error| format!("Penjualan gagal diselesaikan: {error}"))?;

    Ok(SaleSaveResponse {
        id: sale_id,
        total_amount: total,
    })
}

#[tauri::command]
fn export_sales_report(
    app: tauri::AppHandle,
    file_name: String,
    csv_content: String,
) -> Result<String, String> {
    let requested_path = Path::new(&file_name);
    if requested_path.file_name().and_then(|name| name.to_str()) != Some(&file_name)
        || requested_path
            .extension()
            .and_then(|extension| extension.to_str())
            != Some("csv")
    {
        return Err("Nama file ekspor tidak valid.".into());
    }

    let download_dir = app
        .path()
        .download_dir()
        .map_err(|error| format!("Folder Unduhan tidak dapat ditemukan: {error}"))?;
    let file_stem = requested_path
        .file_stem()
        .and_then(|stem| stem.to_str())
        .ok_or_else(|| "Nama file ekspor tidak valid.".to_string())?;
    let mut suffix = 1_u32;

    loop {
        let candidate_name = if suffix == 1 {
            file_name.clone()
        } else {
            format!("{file_stem} ({suffix}).csv")
        };
        let output_path = download_dir.join(candidate_name);

        match OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&output_path)
        {
            Ok(mut file) => {
                file.write_all(csv_content.as_bytes())
                    .map_err(|error| format!("File CSV gagal ditulis: {error}"))?;
                return Ok(output_path.to_string_lossy().into_owned());
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {
                suffix = suffix
                    .checked_add(1)
                    .ok_or_else(|| "Nama file ekspor tidak dapat dibuat.".to_string())?;
            }
            Err(error) => return Err(format!("File CSV gagal disimpan: {error}")),
        }
    }
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
async fn save_finance_export(
    app: tauri::AppHandle,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    let Some(file_path) = app
        .dialog()
        .file()
        .set_title("Simpan transaksi keuangan")
        .set_file_name("transaksi-keuangan.xlsx")
        .add_filter("Excel Workbook", &["xlsx"])
        .blocking_save_file()
    else {
        return Ok(None);
    };

    let mut path = file_path
        .into_path()
        .map_err(|error| format!("Lokasi file tidak valid: {error}"))?;
    let has_xlsx_extension = path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("xlsx"));
    if !has_xlsx_extension {
        path.set_extension("xlsx");
    }

    std::fs::write(&path, bytes).map_err(|error| format!("File Excel gagal disimpan: {error}"))?;

    Ok(Some(path.to_string_lossy().into_owned()))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::new()
                .add_migrations(
                    "sqlite:store.db",
                    vec![
                        tauri_plugin_sql::Migration {
                            version: 1,
                            description: "Create initial inventory and finance schema",
                            sql: include_str!("../migrations/001_initial_schema.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 2,
                            description: "Add item unit and description",
                            sql: include_str!(
                                "../migrations/002_add_item_unit_and_description.sql"
                            ),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 3,
                            description: "Add stock movement reasons and protect outgoing stock",
                            sql: include_str!(
                                "../migrations/003_add_stock_movement_reason_and_outgoing_stock.sql"
                            ),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 4,
                            description: "Add incoming stock receipt details and accounting",
                            sql: include_str!("../migrations/004_add_incoming_stock_receipts.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 5,
                            description: "Add sale payment details",
                            sql: include_str!("../migrations/005_add_sale_payment_details.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 6,
                            description: "Add item soft deletion",
                            sql: include_str!("../migrations/006_add_item_soft_delete.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 7,
                            description: "Add expense payment method",
                            sql: include_str!("../migrations/007_add_expense_payment_method.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 8,
                            description: "Index sales by date for reports",
                            sql: include_str!("../migrations/008_add_sales_date_index.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            save_sale,
            export_sales_report
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            save_sale,
            save_finance_export
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
