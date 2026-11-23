-- CreateEnum
CREATE TYPE "CvKind" AS ENUM ('BASE', 'VERSION', 'SUBMITTED');

-- CreateTable
CREATE TABLE "Cv" (
    "id" UUID NOT NULL,
    "kind" "CvKind" NOT NULL,
    "sourceCvId" UUID,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "schemaVersion" INTEGER NOT NULL,
    "frozenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cv_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CvContact" (
    "cvId" UUID NOT NULL,
    "fullName" TEXT NOT NULL,
    "headline" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "location" TEXT,

    CONSTRAINT "CvContact_pkey" PRIMARY KEY ("cvId")
);

-- CreateTable
CREATE TABLE "ContactLink" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "ContactLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CvSummary" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "CvSummary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Experience" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "company" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "location" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "current" BOOLEAN NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "Experience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExperienceBullet" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "experienceId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "ExperienceBullet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Education" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "institution" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "area" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "current" BOOLEAN NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "Education_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationBullet" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "educationId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "EducationBullet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillGroup" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "SkillGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Skill" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "skillGroupId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "current" BOOLEAN,
    "technologies" TEXT[],
    "sourceId" UUID,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectBullet" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "ProjectBullet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LanguageItem" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "LanguageItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Certification" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "issuer" TEXT,
    "date" TEXT,
    "url" TEXT,
    "sourceId" UUID,

    CONSTRAINT "Certification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomSection" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "CustomSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomSectionItem" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "customSectionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "current" BOOLEAN,
    "sourceId" UUID,

    CONSTRAINT "CustomSectionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomSectionBullet" (
    "id" UUID NOT NULL,
    "cvId" UUID NOT NULL,
    "customSectionItemId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "sourceId" UUID,

    CONSTRAINT "CustomSectionBullet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContactLink_cvId_idx" ON "ContactLink"("cvId");

-- CreateIndex
CREATE UNIQUE INDEX "CvSummary_cvId_key" ON "CvSummary"("cvId");

-- CreateIndex
CREATE INDEX "Experience_cvId_idx" ON "Experience"("cvId");

-- CreateIndex
CREATE INDEX "ExperienceBullet_cvId_idx" ON "ExperienceBullet"("cvId");

-- CreateIndex
CREATE INDEX "Education_cvId_idx" ON "Education"("cvId");

-- CreateIndex
CREATE INDEX "EducationBullet_cvId_idx" ON "EducationBullet"("cvId");

-- CreateIndex
CREATE INDEX "SkillGroup_cvId_idx" ON "SkillGroup"("cvId");

-- CreateIndex
CREATE INDEX "Skill_cvId_idx" ON "Skill"("cvId");

-- CreateIndex
CREATE INDEX "Project_cvId_idx" ON "Project"("cvId");

-- CreateIndex
CREATE INDEX "ProjectBullet_cvId_idx" ON "ProjectBullet"("cvId");

-- CreateIndex
CREATE INDEX "LanguageItem_cvId_idx" ON "LanguageItem"("cvId");

-- CreateIndex
CREATE INDEX "Certification_cvId_idx" ON "Certification"("cvId");

-- CreateIndex
CREATE INDEX "CustomSection_cvId_idx" ON "CustomSection"("cvId");

-- CreateIndex
CREATE INDEX "CustomSectionItem_cvId_idx" ON "CustomSectionItem"("cvId");

-- CreateIndex
CREATE INDEX "CustomSectionBullet_cvId_idx" ON "CustomSectionBullet"("cvId");

-- AddForeignKey
ALTER TABLE "Cv" ADD CONSTRAINT "Cv_sourceCvId_fkey" FOREIGN KEY ("sourceCvId") REFERENCES "Cv"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CvContact" ADD CONSTRAINT "CvContact_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactLink" ADD CONSTRAINT "ContactLink_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CvSummary" ADD CONSTRAINT "CvSummary_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExperienceBullet" ADD CONSTRAINT "ExperienceBullet_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExperienceBullet" ADD CONSTRAINT "ExperienceBullet_experienceId_fkey" FOREIGN KEY ("experienceId") REFERENCES "Experience"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Education" ADD CONSTRAINT "Education_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationBullet" ADD CONSTRAINT "EducationBullet_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationBullet" ADD CONSTRAINT "EducationBullet_educationId_fkey" FOREIGN KEY ("educationId") REFERENCES "Education"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillGroup" ADD CONSTRAINT "SkillGroup_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Skill" ADD CONSTRAINT "Skill_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Skill" ADD CONSTRAINT "Skill_skillGroupId_fkey" FOREIGN KEY ("skillGroupId") REFERENCES "SkillGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectBullet" ADD CONSTRAINT "ProjectBullet_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectBullet" ADD CONSTRAINT "ProjectBullet_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LanguageItem" ADD CONSTRAINT "LanguageItem_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certification" ADD CONSTRAINT "Certification_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomSection" ADD CONSTRAINT "CustomSection_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomSectionItem" ADD CONSTRAINT "CustomSectionItem_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomSectionItem" ADD CONSTRAINT "CustomSectionItem_customSectionId_fkey" FOREIGN KEY ("customSectionId") REFERENCES "CustomSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomSectionBullet" ADD CONSTRAINT "CustomSectionBullet_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "Cv"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomSectionBullet" ADD CONSTRAINT "CustomSectionBullet_customSectionItemId_fkey" FOREIGN KEY ("customSectionItemId") REFERENCES "CustomSectionItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE FUNCTION "reject_frozen_cv"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."frozenAt" IS NOT NULL THEN
    RAISE EXCEPTION 'Cv % is submitted and immutable', OLD."id";
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER "Cv_frozen" BEFORE UPDATE OR DELETE ON "Cv"
  FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv"();

CREATE FUNCTION "reject_frozen_cv_content"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  oldCv uuid := CASE WHEN TG_OP <> 'INSERT' THEN OLD."cvId" END;
  newCv uuid := CASE WHEN TG_OP <> 'DELETE' THEN NEW."cvId" END;
BEGIN
  IF EXISTS (SELECT 1 FROM "Cv" WHERE "id" IN (oldCv, newCv) AND "frozenAt" IS NOT NULL) THEN
    RAISE EXCEPTION '% of submitted Cv % is immutable', TG_TABLE_NAME, COALESCE(oldCv, newCv);
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER "CvContact_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "CvContact" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "ContactLink_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "ContactLink" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "CvSummary_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "CvSummary" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "Experience_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "Experience" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "ExperienceBullet_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "ExperienceBullet" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "Education_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "Education" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "EducationBullet_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "EducationBullet" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "SkillGroup_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "SkillGroup" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "Skill_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "Skill" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "Project_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "Project" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "ProjectBullet_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "ProjectBullet" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "LanguageItem_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "LanguageItem" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "Certification_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "Certification" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "CustomSection_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "CustomSection" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "CustomSectionItem_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "CustomSectionItem" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
CREATE TRIGGER "CustomSectionBullet_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "CustomSectionBullet" FOR EACH ROW EXECUTE FUNCTION "reject_frozen_cv_content"();
