-- CreateTable
CREATE TABLE "OfficialLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "steps" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficialLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OfficialLink_userId_module_idx" ON "OfficialLink"("userId", "module");

-- AddForeignKey
ALTER TABLE "OfficialLink" ADD CONSTRAINT "OfficialLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
