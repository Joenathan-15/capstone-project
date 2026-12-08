// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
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
                            sql: include_str!("../migrations/002_add_item_unit_and_description.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 3,
                            description: "Add stock movement reasons and protect outgoing stock",
                            sql: include_str!("../migrations/003_add_stock_movement_reason_and_outgoing_stock.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 4,
                            description: "Add incoming stock receipt details and accounting",
                            sql: include_str!("../migrations/004_add_incoming_stock_receipts.sql"),
                            description: "Add expense payment method",
                            sql: include_str!("../migrations/004_add_expense_payment_method.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
