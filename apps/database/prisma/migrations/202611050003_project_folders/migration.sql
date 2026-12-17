CREATE TABLE "project_folders" (
  "id" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "path" TEXT NOT NULL,
  "syncedRevision" INTEGER,
  "lastError" JSONB,
  "managedFiles" JSONB NOT NULL DEFAULT '{}',
  CONSTRAINT "project_folders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_folders_synced_revision" CHECK ("syncedRevision" IS NULL OR "syncedRevision" > 0),
  CONSTRAINT "project_folders_path_length" CHECK (length("path") BETWEEN 1 AND 4096),
  CONSTRAINT "project_folders_managed_files_object" CHECK (jsonb_typeof("managedFiles") = 'object'),
  CONSTRAINT "project_folders_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "project_folders_projectId_key" ON "project_folders"("projectId");
CREATE UNIQUE INDEX "project_folders_path_key" ON "project_folders"("path");
