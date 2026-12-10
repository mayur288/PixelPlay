use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("images", |table| {
            table.uuid("id").primary();
            table.string("original_filename");
            table.string("storage_path");
            table.string("mime_type");
            table.big_integer("file_size");
            table.integer("width").nullable();
            table.integer("height").nullable();
            table.timestamps();
        })
        .await
}