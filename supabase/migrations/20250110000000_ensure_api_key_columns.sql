-- Ensure API key columns exist in profiles table
-- This migration is idempotent and safe to run multiple times

DO $$ 
BEGIN
    -- Add gemini_api_key if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'gemini_api_key'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN gemini_api_key TEXT;
    END IF;
    
    -- Add huggingface_api_key if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'huggingface_api_key'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN huggingface_api_key TEXT;
    END IF;
    
    -- Add kaggle_api_key if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'kaggle_api_key'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN kaggle_api_key TEXT;
    END IF;
END $$;
