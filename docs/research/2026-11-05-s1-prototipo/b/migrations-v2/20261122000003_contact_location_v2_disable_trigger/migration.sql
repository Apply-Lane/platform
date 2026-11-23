ALTER TABLE "CvContact" ADD COLUMN "city" TEXT, ADD COLUMN "country" TEXT;

ALTER TABLE "CvContact" DISABLE TRIGGER "CvContact_frozen";

UPDATE "CvContact"
SET "city" = CASE WHEN strpos("location", ',') > 0 THEN trim(regexp_replace("location", ',[^,]*$', '')) ELSE trim("location") END,
    "country" = CASE WHEN strpos("location", ',') > 0 THEN trim(substring("location" from '[^,]*$')) END
WHERE "location" IS NOT NULL;

ALTER TABLE "CvContact" ENABLE TRIGGER "CvContact_frozen";

ALTER TABLE "CvContact" DROP COLUMN "location";
