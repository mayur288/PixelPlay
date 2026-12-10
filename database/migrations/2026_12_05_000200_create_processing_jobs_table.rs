use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("processing_jobs", |table| {
            table.uuid("id").primary();
            table
                .foreign_uuid("image_id")
                .constrained()
                .cascade_on_delete();
            table.string("operation");
            table.jsonb("parameters");
            table.string("status");
            table.string("output_path").nullable();
            table.big_integer("output_size").nullable();
            table.string("output_format").nullable();
            table.integer("output_width").nullable();
            table.integer("output_height").nullable();
            table.big_integer("processing_time_ms").nullable();
            table.text("error_message").nullable();
            table.timestamp("completed_at").nullable();
            table.timestamps();

            table.index(["status"]);
            table.index(["image_id"]);
            table.index(["created_at"]);
        })
        .await
}