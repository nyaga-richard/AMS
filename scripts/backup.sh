#!/bin/bash
# Backup script for Apartment Management System
# Run via cron: 0 2 * * * /opt/apartment-management/scripts/backup.sh

set -euo pipefail

BACKUP_DIR="/opt/apartment-management/backups"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=30

# Create backup directory
mkdir -p "$BACKUP_DIR"

echo "[$(date)] Starting backup..."

# Backup database
echo "[$(date)] Backing up database..."
docker-compose exec -T postgres pg_dump -U ams_user apartment_ms | gzip > "$BACKUP_DIR/db_$DATE.sql.gz"

# Backup uploads
echo "[$(date)] Backing up uploads..."
tar -czf "$BACKUP_DIR/uploads_$DATE.tar.gz" -C /opt/apartment-management/backend uploads/ 2>/dev/null || true

# Remove old backups
echo "[$(date)] Cleaning old backups..."
find "$BACKUP_DIR" -type f -mtime +$RETENTION_DAYS -delete

echo "[$(date)] Backup completed successfully!"
echo "[$(date)] Backup files:"
ls -lh "$BACKUP_DIR"/db_$DATE* "$BACKUP_DIR"/uploads_$DATE*
