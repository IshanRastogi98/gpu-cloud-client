ALTER TABLE "users" RENAME COLUMN "credits_balance_cents" TO "credits_balance_paise";--> statement-breakpoint
ALTER TABLE "wallet_transactions" RENAME COLUMN "amount_cents" TO "amount_paise";