use std::path::Path;

use rusqlite::{params, Connection, OptionalExtension, Transaction};

use crate::{
    errors::{AppError, AppResult},
    models::DawTemplate,
};

pub struct DawTemplateRepository;

impl DawTemplateRepository {
    pub fn list(connection: &Connection) -> AppResult<Vec<DawTemplate>> {
        let mut statement = connection.prepare(
            "SELECT id, name, daw, extension, file_path, is_default
             FROM daw_templates
             ORDER BY daw COLLATE NOCASE, is_default DESC, name COLLATE NOCASE, id",
        )?;
        let rows = statement.query_map([], map_template)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn add(
        connection: &mut Connection,
        name: &str,
        daw: &str,
        extension: &str,
        file_path: &str,
    ) -> AppResult<DawTemplate> {
        let transaction = connection.transaction()?;
        let duplicate = transaction
            .query_row(
                "SELECT id FROM daw_templates WHERE daw = ?1 COLLATE NOCASE AND file_path = ?2",
                params![daw, file_path],
                |row| row.get::<_, i64>(0),
            )
            .optional()?;
        if duplicate.is_some() {
            return Err(AppError::InvalidProject(
                "Esta plantilla ya está configurada para el DAW seleccionado".into(),
            ));
        }

        let has_default = transaction.query_row(
            "SELECT EXISTS(SELECT 1 FROM daw_templates WHERE daw = ?1 COLLATE NOCASE AND is_default = 1)",
            [daw],
            |row| row.get::<_, bool>(0),
        )?;
        transaction.execute(
            "INSERT INTO daw_templates (name, daw, extension, file_path, is_default)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![name, daw, extension, file_path, !has_default],
        )?;
        let id = transaction.last_insert_rowid();
        let template = get(&transaction, id)?.ok_or_else(|| {
            AppError::InvalidProject("No se pudo recuperar la plantilla creada".into())
        })?;
        transaction.commit()?;
        Ok(template)
    }

    pub fn set_default(connection: &mut Connection, id: i64) -> AppResult<()> {
        let transaction = connection.transaction()?;
        let template = transaction
            .query_row(
                "SELECT daw, file_path FROM daw_templates WHERE id = ?1",
                [id],
                |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?)),
            )
            .optional()?
            .ok_or_else(|| AppError::InvalidProject("La plantilla ya no existe".into()))?;
        if !Path::new(&template.1).is_file() {
            return Err(AppError::InvalidProject(
                "El archivo de esta plantilla ya no está disponible".into(),
            ));
        }
        transaction.execute(
            "UPDATE daw_templates SET is_default = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE daw = ?1 COLLATE NOCASE",
            [&template.0],
        )?;
        transaction.execute(
            "UPDATE daw_templates SET is_default = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id = ?1",
            [id],
        )?;
        transaction.commit()?;
        Ok(())
    }

    pub fn remove(connection: &mut Connection, id: i64) -> AppResult<()> {
        let transaction = connection.transaction()?;
        let removed = transaction
            .query_row(
                "SELECT daw, is_default FROM daw_templates WHERE id = ?1",
                [id],
                |row| Ok((row.get::<_, String>(0)?, row.get::<_, bool>(1)?)),
            )
            .optional()?
            .ok_or_else(|| AppError::InvalidProject("La plantilla ya no existe".into()))?;
        transaction.execute("DELETE FROM daw_templates WHERE id = ?1", [id])?;
        if removed.1 {
            let candidates = {
                let mut statement = transaction.prepare(
                    "SELECT id, file_path FROM daw_templates WHERE daw = ?1 COLLATE NOCASE
                     ORDER BY name COLLATE NOCASE, id",
                )?;
                let rows = statement
                    .query_map([&removed.0], |row| {
                        Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
                    })?
                    .collect::<Result<Vec<_>, _>>()?;
                rows
            };
            let replacement = candidates
                .iter()
                .find(|(_, path)| Path::new(path).is_file())
                .or_else(|| candidates.first())
                .map(|(candidate_id, _)| *candidate_id);
            if let Some(replacement) = replacement {
                transaction.execute(
                    "UPDATE daw_templates SET is_default = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
                     WHERE id = ?1",
                    [replacement],
                )?;
            }
        }
        transaction.commit()?;
        Ok(())
    }
}

fn get(transaction: &Transaction<'_>, id: i64) -> AppResult<Option<DawTemplate>> {
    transaction
        .query_row(
            "SELECT id, name, daw, extension, file_path, is_default
             FROM daw_templates WHERE id = ?1",
            [id],
            map_template,
        )
        .optional()
        .map_err(Into::into)
}

fn map_template(row: &rusqlite::Row<'_>) -> rusqlite::Result<DawTemplate> {
    let file_path = row.get::<_, String>(4)?;
    Ok(DawTemplate {
        id: row.get(0)?,
        name: row.get(1)?,
        daw: row.get(2)?,
        extension: row.get(3)?,
        is_missing: !Path::new(&file_path).is_file(),
        file_path,
        is_default: row.get(5)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::{configure_connection, migrations};

    fn connection() -> Connection {
        let mut connection = Connection::open_in_memory().expect("database");
        configure_connection(&connection).expect("configure");
        migrations::run(&mut connection).expect("migrate");
        connection
    }

    #[test]
    fn manages_multiple_templates_and_promotes_a_replacement_default() {
        let directory = tempfile::tempdir().expect("templates");
        let first_path = directory.path().join("Minimal.flp");
        let second_path = directory.path().join("Recording.flp");
        std::fs::write(&first_path, b"first").expect("first template");
        std::fs::write(&second_path, b"second").expect("second template");
        let mut connection = connection();

        let first = DawTemplateRepository::add(
            &mut connection,
            "Minimal",
            "FL Studio",
            ".flp",
            &first_path.to_string_lossy(),
        )
        .expect("first");
        let second = DawTemplateRepository::add(
            &mut connection,
            "Grabación",
            "FL Studio",
            ".flp",
            &second_path.to_string_lossy(),
        )
        .expect("second");
        let missing = DawTemplateRepository::add(
            &mut connection,
            "Ausente",
            "FL Studio",
            ".flp",
            &directory.path().join("Missing.flp").to_string_lossy(),
        )
        .expect("missing");

        assert!(first.is_default);
        assert!(!second.is_default);
        assert!(DawTemplateRepository::set_default(&mut connection, missing.id).is_err());
        DawTemplateRepository::set_default(&mut connection, second.id).expect("set default");
        DawTemplateRepository::remove(&mut connection, second.id).expect("remove default");

        let templates = DawTemplateRepository::list(&connection).expect("list");
        assert_eq!(templates.len(), 2);
        let promoted = templates
            .iter()
            .find(|item| item.is_default)
            .expect("default");
        assert_eq!(promoted.id, first.id);
        assert!(!promoted.is_missing);
    }
}
