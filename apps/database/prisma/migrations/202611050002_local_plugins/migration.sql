CREATE TABLE "local_plugins" (
  "id" UUID NOT NULL,
  "slot" INTEGER NOT NULL,
  "pluginId" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "manifest" JSONB NOT NULL,
  "source" TEXT NOT NULL,
  "fingerprint" VARCHAR(64) NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "removedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "local_plugins_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "local_plugins_slot_capacity" CHECK ("slot" >= 0 AND "slot" < 64),
  CONSTRAINT "local_plugins_removed_disabled" CHECK ("removedAt" IS NULL OR "enabled" = false)
);
CREATE UNIQUE INDEX "local_plugins_slot_key" ON "local_plugins"("slot");
CREATE UNIQUE INDEX "local_plugins_fingerprint_key" ON "local_plugins"("fingerprint");
CREATE UNIQUE INDEX "local_plugins_pluginId_version_key" ON "local_plugins"("pluginId", "version");
