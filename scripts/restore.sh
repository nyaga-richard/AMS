#!/bin/bash
# Restore script for Apartment Management System
# Usage: ./scripts/restore.sh <backup_file.sql.gz>

set -euo pipefail

if [ -z "${1:-}" ]; then
    echo "Usage: $0 <backup_file.sql.gz>"
    exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "$BACKUP_FILE" ]; then
    echo "Error: File not found: $BACKUP_FILE"
    exit 1
fi

echo "WARNING: This will restore the database from: $BACKUP_FILE"
echo "This will OVERWRITE all existing data!"
read -p "Are you sure? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "Restore cancelled."
    exit 0
fi

echo "Restoring database..."
gunzip -c "$BACKUP_FILE" | docker-compose exec -T postgres psql -U ams_user apartment_ms

echo "Restore completed!"
