CREATE TYPE "public"."tali_turu" AS ENUM('tali', 'produktor');--> statement-breakpoint
CREATE TABLE "sifre_sifirlamalar" (
	"id" serial PRIMARY KEY NOT NULL,
	"kullanici_id" integer NOT NULL,
	"token_ozet" text NOT NULL,
	"son_gecerlilik" timestamp with time zone NOT NULL,
	"kullanildi" timestamp with time zone,
	"olusturma" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sifre_sifirlamalar_token_ozet_unique" UNIQUE("token_ozet")
);
--> statement-breakpoint
CREATE TABLE "talilar" (
	"id" serial PRIMARY KEY NOT NULL,
	"ad" text NOT NULL,
	"tur" "tali_turu" DEFAULT 'tali' NOT NULL,
	"yetkili" text DEFAULT '' NOT NULL,
	"telefon" text DEFAULT '' NOT NULL,
	"eposta" text DEFAULT '' NOT NULL,
	"notlar" text DEFAULT '' NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	"olusturma" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "kartlar" ADD COLUMN "calisana_gorunur" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "kullanicilar" ADD COLUMN "tema" jsonb;--> statement-breakpoint
ALTER TABLE "musteriler" ADD COLUMN "tali_id" integer;--> statement-breakpoint
ALTER TABLE "sifre_sifirlamalar" ADD CONSTRAINT "sifre_sifirlamalar_kullanici_id_kullanicilar_id_fk" FOREIGN KEY ("kullanici_id") REFERENCES "public"."kullanicilar"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sifirlama_kullanici_idx" ON "sifre_sifirlamalar" USING btree ("kullanici_id");--> statement-breakpoint
ALTER TABLE "musteriler" ADD CONSTRAINT "musteriler_tali_id_talilar_id_fk" FOREIGN KEY ("tali_id") REFERENCES "public"."talilar"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "musteriler_tali_idx" ON "musteriler" USING btree ("tali_id");