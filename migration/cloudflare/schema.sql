-- Generado por scripts/cloudflare/gen-schema.mjs
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  user_metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE auth_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  user_metadata TEXT NOT NULL DEFAULT '{}',
  create_user INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE "profiles" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "full_name" TEXT,
  "avatar_url" TEXT,
  "role" TEXT NOT NULL DEFAULT 'student',
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "phone" TEXT,
  "patient_status" TEXT DEFAULT 'prospect',
  "therapist_notes" TEXT,
  "admission_data" TEXT,
  PRIMARY KEY (id),
  FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE,
  CHECK ((role IN ('student', 'admin')))
);
CREATE TABLE "blog_posts" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "excerpt" TEXT,
  "content" TEXT,
  "featured_image_url" TEXT,
  "tags" TEXT,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "seo_title" TEXT,
  "seo_description" TEXT,
  "author_id" TEXT,
  "published_at" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (slug),
  FOREIGN KEY (author_id) REFERENCES profiles(id)
);
CREATE TABLE "booking_alert_templates" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "event_type_slug" TEXT NOT NULL,
  "trigger" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "subject" TEXT,
  "body" TEXT NOT NULL,
  "is_active" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (event_type_slug, trigger, channel),
  CHECK ((channel IN ('email', 'whatsapp'))),
  CHECK ((trigger IN ('confirmation', 'reminder_24h', 'reminder_1h', 'cancellation', 'reschedule', 'pending', 'rejection', 'requires_approval', 'followup_24h', 'followup_72h')))
);
CREATE TABLE "bookings" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "booking_code" TEXT NOT NULL DEFAULT (upper(substr(hex(randomblob(4)),1,8))),
  "type" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "time_slot" TEXT NOT NULL,
  "patient_name" TEXT NOT NULL,
  "patient_email" TEXT NOT NULL,
  "patient_phone" TEXT NOT NULL DEFAULT '',
  "notes" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'confirmed',
  "google_event_id" TEXT,
  "google_event_link" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "zoom_meeting_id" INTEGER,
  "zoom_join_url" TEXT NOT NULL DEFAULT '',
  "zoom_start_url" TEXT NOT NULL DEFAULT '',
  "reminder_24h_sent_at" TEXT,
  "reminder_1h_sent_at" TEXT,
  "cancelled_at" TEXT,
  "answers" TEXT DEFAULT '{}',
  "approved_at" TEXT,
  "rejected_at" TEXT,
  "rejection_reason" TEXT,
  "followup_24h_sent_at" TEXT,
  "followup_72h_sent_at" TEXT,
  "cancel_reason" TEXT,
  "user_tz" TEXT,
  PRIMARY KEY (id),
  UNIQUE (booking_code),
  CHECK ((status IN ('confirmed', 'cancelled', 'rescheduled')))
);
CREATE TABLE "calendar_blackouts" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "date_start" TEXT NOT NULL,
  "date_end" TEXT,
  "reason" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id)
);
CREATE TABLE "courses" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "thumbnail_url" TEXT,
  "instructor_name" TEXT NOT NULL DEFAULT 'Juan Pablo Loaiza',
  "instructor_bio" TEXT NOT NULL DEFAULT '',
  "instructor_photo_url" TEXT,
  "is_free" INTEGER NOT NULL DEFAULT 1,
  "is_published" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "notify_completion_user" INTEGER NOT NULL DEFAULT 1,
  "notify_completion_admin" INTEGER NOT NULL DEFAULT 1,
  "admin_notify_email" TEXT NOT NULL DEFAULT '"contacto@juanpabloloaiza.com"',
  PRIMARY KEY (id),
  UNIQUE (slug)
);
CREATE TABLE "certificates" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "verify_token" TEXT NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  "issued_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "pdf_url" TEXT,
  PRIMARY KEY (id),
  UNIQUE (user_id, course_id),
  UNIQUE (verify_token),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
CREATE TABLE "patient_packs" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "pack_type" INTEGER NOT NULL,
  "sessions_total" INTEGER NOT NULL,
  "sessions_used" INTEGER NOT NULL DEFAULT 0,
  "start_date" TEXT NOT NULL,
  "end_date" TEXT NOT NULL,
  "price_paid" REAL,
  "notes" TEXT,
  "is_active" INTEGER NOT NULL DEFAULT 1,
  "reminders_enabled" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CHECK ((pack_type IN (1, 3, 5)))
);
CREATE TABLE "comms_log" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "pack_id" TEXT,
  "type" TEXT NOT NULL,
  "subject" TEXT,
  "body_preview" TEXT,
  "sent_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "status" TEXT NOT NULL DEFAULT 'sent',
  PRIMARY KEY (id),
  FOREIGN KEY (pack_id) REFERENCES patient_packs(id),
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
CREATE TABLE "content_ideas" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "seed_keyword" TEXT NOT NULL,
  "geo" TEXT NOT NULL DEFAULT '',
  "source" TEXT NOT NULL,
  "source_ref" TEXT,
  "opportunity_score" REAL NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'new',
  "notes" TEXT,
  "blog_post_id" TEXT,
  PRIMARY KEY (id),
  UNIQUE (seed_keyword, geo, source),
  FOREIGN KEY (blog_post_id) REFERENCES blog_posts(id) ON DELETE SET NULL
);
CREATE TABLE "crm_settings" (
  "key" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (key)
);
CREATE TABLE "enrollments" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "enrolled_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "completed_at" TEXT,
  PRIMARY KEY (id),
  UNIQUE (user_id, course_id),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
CREATE TABLE "event_types" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "slug" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "duration_min" INTEGER NOT NULL,
  "buffer_before_min" INTEGER NOT NULL DEFAULT 0,
  "buffer_after_min" INTEGER NOT NULL DEFAULT 0,
  "color" TEXT NOT NULL DEFAULT '#C5A059',
  "description" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "booking_questions" TEXT DEFAULT '[]',
  "requires_confirmation" INTEGER DEFAULT 0,
  "redirect_url" TEXT,
  "max_active_per_email" INTEGER DEFAULT 0,
  "allow_cancellation" INTEGER DEFAULT 1,
  "allow_reschedule" INTEGER DEFAULT 1,
  "cancellation_cutoff_hours" INTEGER DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE (slug)
);
CREATE TABLE "events" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "session_id" TEXT,
  "user_id" TEXT,
  "event_name" TEXT NOT NULL,
  "path" TEXT,
  "props" TEXT DEFAULT '{}',
  "utm_source" TEXT,
  "utm_medium" TEXT,
  "utm_campaign" TEXT,
  PRIMARY KEY (id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE "forms" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "schema" TEXT NOT NULL DEFAULT '{"logic": [], "questions": []}',
  "settings" TEXT NOT NULL DEFAULT '{}',
  "patient_mapping" TEXT,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "is_admission" INTEGER NOT NULL DEFAULT 0,
  "notify_email" INTEGER NOT NULL DEFAULT 1,
  "notify_whatsapp" INTEGER NOT NULL DEFAULT 0,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "published_at" TEXT,
  PRIMARY KEY (id),
  UNIQUE (slug),
  CHECK ((status IN ('draft', 'published', 'deleted')))
);
CREATE TABLE "patients" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "pack_size" INTEGER NOT NULL,
  "sessions_used" INTEGER NOT NULL DEFAULT 0,
  "start_date" TEXT NOT NULL,
  "end_date" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'active',
  "notes" TEXT,
  "reminder_day" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "first_name" TEXT NOT NULL,
  "last_name" TEXT NOT NULL,
  "total_sessions" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  CHECK ((pack_size IN (3, 5, 8))),
  CHECK (((reminder_day >= 0) AND (reminder_day <= 6)))
);
CREATE TABLE "form_submissions" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "form_id" TEXT NOT NULL,
  "form_schema_snapshot" TEXT NOT NULL,
  "answers" TEXT NOT NULL,
  "email" TEXT,
  "full_name" TEXT,
  "phone" TEXT,
  "patient_id" TEXT,
  "notify_status" TEXT NOT NULL DEFAULT '{}',
  "ip" TEXT,
  "user_agent" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE SET NULL
);
CREATE TABLE "google_calendar_tokens" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "access_token" TEXT NOT NULL,
  "refresh_token" TEXT,
  "expires_at" TEXT NOT NULL,
  "calendar_id" TEXT NOT NULL DEFAULT 'primary',
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE "gsc_queries" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "date" TEXT NOT NULL,
  "query" TEXT NOT NULL,
  "country" TEXT NOT NULL,
  "clicks" INTEGER NOT NULL DEFAULT 0,
  "impressions" INTEGER NOT NULL DEFAULT 0,
  "ctr" REAL NOT NULL DEFAULT 0,
  "position" REAL NOT NULL DEFAULT 0,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (date, query, country)
);
CREATE TABLE "sections" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "course_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);
CREATE TABLE "lessons" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "section_id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "duration_seconds" INTEGER NOT NULL DEFAULT 0,
  "video_url" TEXT,
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "is_published" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (slug),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE
);
CREATE TABLE "lesson_progress" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "lesson_id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "watch_seconds" INTEGER NOT NULL DEFAULT 0,
  "duration_seconds" INTEGER NOT NULL DEFAULT 0,
  "is_completed" INTEGER NOT NULL DEFAULT 0,
  "completed_at" TEXT,
  "last_watched_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "real_play_seconds" INTEGER DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE (user_id, lesson_id),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
CREATE TABLE "newsletter_automations" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "kind" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "enabled" INTEGER NOT NULL DEFAULT 0,
  "config" TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (id),
  UNIQUE (kind),
  CHECK ((kind IN ('welcome', 'reengagement')))
);
CREATE TABLE "newsletter_campaigns" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "name" TEXT NOT NULL,
  "subject" TEXT NOT NULL DEFAULT '',
  "preheader" TEXT DEFAULT '',
  "template_kind" TEXT NOT NULL DEFAULT 'editorial',
  "template_data" TEXT NOT NULL DEFAULT '{}',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "scheduled_at" TEXT,
  "sent_at" TEXT,
  "sender_name" TEXT DEFAULT 'Juan Pablo Loaiza',
  "sender_email" TEXT DEFAULT 'newsletter@juanpabloloaiza.com',
  "segment" TEXT NOT NULL DEFAULT '{"tags": [], "status": "confirmed"}',
  "stats_cache" TEXT NOT NULL DEFAULT '{"sent": 0, "opened": 0, "bounced": 0, "clicked": 0, "delivered": 0, "complained": 0, "recipients": 0}',
  "created_by" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (created_by) REFERENCES users(id),
  CHECK ((status IN ('draft', 'scheduled', 'sending', 'sent', 'canceled', 'failed'))),
  CHECK ((template_kind IN ('editorial', 'announcement', 'welcome', 'reengagement')))
);
CREATE TABLE "newsletter_imports" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "filename" TEXT NOT NULL,
  "total_rows" INTEGER NOT NULL DEFAULT 0,
  "inserted" INTEGER NOT NULL DEFAULT 0,
  "skipped_duplicates" INTEGER NOT NULL DEFAULT 0,
  "errors" TEXT NOT NULL DEFAULT '[]',
  "created_by" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (created_by) REFERENCES users(id)
);
CREATE TABLE "newsletter_subscribers" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "name" TEXT NOT NULL,
  "apellido" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "status" TEXT NOT NULL DEFAULT 'pending',
  "confirmed_at" TEXT,
  "unsubscribed_at" TEXT,
  "confirm_token" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "unsubscribe_token" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "source" TEXT DEFAULT 'web',
  "tags" TEXT DEFAULT '[]',
  "last_engaged_at" TEXT,
  PRIMARY KEY (id),
  UNIQUE (email),
  CHECK ((status IN ('pending', 'confirmed', 'unsubscribed', 'bounced', 'complained', 'deleted')))
);
CREATE TABLE "newsletter_sends" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "campaign_id" TEXT NOT NULL,
  "subscriber_id" TEXT NOT NULL,
  "resend_id" TEXT,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "sent_at" TEXT,
  "opened_at" TEXT,
  "clicked_at" TEXT,
  "error" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (campaign_id) REFERENCES newsletter_campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (subscriber_id) REFERENCES newsletter_subscribers(id) ON DELETE CASCADE,
  CHECK ((status IN ('queued', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'failed')))
);
CREATE TABLE "newsletter_templates" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "kind" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT DEFAULT '',
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_default" INTEGER NOT NULL DEFAULT 0,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  CHECK ((kind IN ('editorial', 'announcement', 'welcome', 'reengagement')))
);
CREATE TABLE "notes" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "lesson_id" TEXT NOT NULL,
  "content" TEXT NOT NULL DEFAULT '',
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (user_id, lesson_id),
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
CREATE TABLE "page_views" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "path" TEXT NOT NULL,
  "referrer" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "session_id" TEXT,
  "user_agent" TEXT,
  "utm_source" TEXT,
  "utm_medium" TEXT,
  "utm_campaign" TEXT,
  "utm_content" TEXT,
  "utm_term" TEXT,
  "device_type" TEXT
);
CREATE TABLE "patient_logs" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "patient_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);
CREATE TABLE "patient_session_purchases" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "patient_id" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "notes" TEXT,
  "purchased_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  CHECK ((quantity > 0))
);
CREATE TABLE "questions" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "user_id" TEXT NOT NULL,
  "lesson_id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "answer" TEXT,
  "answered_by" TEXT,
  "answered_at" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (answered_by) REFERENCES profiles(id),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
);
CREATE TABLE "reminder_configs" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "label" TEXT,
  "day_of_week" INTEGER NOT NULL,
  "hour_chile" INTEGER NOT NULL,
  "channels" TEXT NOT NULL DEFAULT '["whatsapp","email"]',
  "patient_filter" TEXT NOT NULL DEFAULT 'active',
  "whatsapp_template" TEXT,
  "send_mode" TEXT NOT NULL DEFAULT 'batch',
  "delay_min" INTEGER NOT NULL DEFAULT 30,
  "delay_max" INTEGER NOT NULL DEFAULT 120,
  "is_active" INTEGER NOT NULL DEFAULT 1,
  "last_run_at" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "minute_chile" INTEGER NOT NULL DEFAULT 0,
  "patient_ids" TEXT,
  PRIMARY KEY (id),
  CHECK (((day_of_week >= 0) AND (day_of_week <= 6))),
  CHECK (((hour_chile >= 0) AND (hour_chile <= 23))),
  CHECK (((minute_chile >= 0) AND (minute_chile <= 59))),
  CHECK ((patient_filter IN ('active', 'paused', 'finished', 'all', 'without_appointment', 'with_appointment', 'without_appointment_next_week', 'with_appointment_next_week', 'specific'))),
  CHECK ((send_mode IN ('batch', 'human')))
);
CREATE TABLE "reminder_run_logs" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "run_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "chile_day" INTEGER NOT NULL,
  "chile_hour" INTEGER NOT NULL,
  "chile_minute" INTEGER NOT NULL,
  "configs_matched" INTEGER NOT NULL DEFAULT 0,
  "results" TEXT,
  "top_error" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id)
);
CREATE TABLE "saved_content_items" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "type" TEXT NOT NULL,
  "keyword" TEXT NOT NULL,
  "geo" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "data" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "notes" TEXT,
  PRIMARY KEY (id),
  CHECK ((status IN ('pending', 'developing', 'done'))),
  CHECK ((type IN ('trend', 'angle')))
);
CREATE TABLE "therapy_sessions" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "pack_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "scheduled_at" TEXT,
  "status" TEXT NOT NULL DEFAULT 'scheduled',
  "therapist_notes" TEXT,
  "progress_score" INTEGER,
  "topic" TEXT,
  "follow_up_required" INTEGER NOT NULL DEFAULT 0,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  FOREIGN KEY (pack_id) REFERENCES patient_packs(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CHECK (((progress_score >= 1) AND (progress_score <= 10)))
);
CREATE TABLE "trends_interest_timeline" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "keyword" TEXT NOT NULL,
  "geo" TEXT NOT NULL,
  "interest_score" INTEGER NOT NULL,
  "recorded_date" TEXT NOT NULL DEFAULT (date('now')),
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (keyword, geo, recorded_date),
  CHECK (((interest_score >= 0) AND (interest_score <= 100)))
);
CREATE TABLE "trends_run_logs" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "run_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "duration_ms" INTEGER,
  "trends_inserted" INTEGER DEFAULT 0,
  "gsc_inserted" INTEGER DEFAULT 0,
  "ideas_inserted" INTEGER DEFAULT 0,
  "errors" TEXT,
  PRIMARY KEY (id)
);
CREATE TABLE "trends_seeds" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "keyword" TEXT NOT NULL,
  "active" INTEGER NOT NULL DEFAULT 1,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "category" TEXT NOT NULL DEFAULT 'spiritual',
  PRIMARY KEY (id),
  UNIQUE (keyword)
);
CREATE TABLE "trends_snapshots" (
  "id" TEXT NOT NULL DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
  "captured_at" TEXT NOT NULL DEFAULT (date('now')),
  "geo" TEXT NOT NULL,
  "keyword" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "seed_keyword" TEXT NOT NULL DEFAULT '',
  "interest_score" INTEGER,
  "rising" INTEGER DEFAULT 0,
  "raw" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (id),
  UNIQUE (captured_at, geo, keyword, source, seed_keyword)
);
CREATE UNIQUE INDEX bookings_active_slot_unique ON "bookings" (date, time_slot) WHERE (status = 'confirmed');
CREATE UNIQUE INDEX newsletter_subscribers_confirm_token_idx ON "newsletter_subscribers" (confirm_token);
CREATE UNIQUE INDEX newsletter_subscribers_unsubscribe_token_idx ON "newsletter_subscribers" (unsubscribe_token);
CREATE UNIQUE INDEX forms_one_admission_idx ON "forms" (is_admission) WHERE (is_admission = 1);
CREATE INDEX idx_profiles_id ON "profiles" (id);
CREATE INDEX idx_blog_posts_author_id ON "blog_posts" (author_id);
CREATE INDEX idx_certificates_course_id ON "certificates" (course_id);
CREATE INDEX idx_certificates_user_id ON "certificates" (user_id);
CREATE INDEX idx_patient_packs_user_id ON "patient_packs" (user_id);
CREATE INDEX idx_comms_log_pack_id ON "comms_log" (pack_id);
CREATE INDEX idx_comms_log_user_id ON "comms_log" (user_id);
CREATE INDEX idx_content_ideas_blog_post_id ON "content_ideas" (blog_post_id);
CREATE INDEX idx_enrollments_course_id ON "enrollments" (course_id);
CREATE INDEX idx_enrollments_user_id ON "enrollments" (user_id);
CREATE INDEX idx_events_user_id ON "events" (user_id);
CREATE INDEX idx_form_submissions_form_id ON "form_submissions" (form_id);
CREATE INDEX idx_form_submissions_patient_id ON "form_submissions" (patient_id);
CREATE INDEX idx_google_calendar_tokens_user_id ON "google_calendar_tokens" (user_id);
CREATE INDEX idx_sections_course_id ON "sections" (course_id);
CREATE INDEX idx_lessons_course_id ON "lessons" (course_id);
CREATE INDEX idx_lessons_section_id ON "lessons" (section_id);
CREATE INDEX idx_lesson_progress_course_id ON "lesson_progress" (course_id);
CREATE INDEX idx_lesson_progress_lesson_id ON "lesson_progress" (lesson_id);
CREATE INDEX idx_lesson_progress_user_id ON "lesson_progress" (user_id);
CREATE INDEX idx_newsletter_campaigns_created_by ON "newsletter_campaigns" (created_by);
CREATE INDEX idx_newsletter_imports_created_by ON "newsletter_imports" (created_by);
CREATE INDEX idx_newsletter_sends_campaign_id ON "newsletter_sends" (campaign_id);
CREATE INDEX idx_newsletter_sends_subscriber_id ON "newsletter_sends" (subscriber_id);
CREATE INDEX idx_notes_lesson_id ON "notes" (lesson_id);
CREATE INDEX idx_notes_user_id ON "notes" (user_id);
CREATE INDEX idx_patient_logs_patient_id ON "patient_logs" (patient_id);
CREATE INDEX idx_patient_session_purchases_patient_id ON "patient_session_purchases" (patient_id);
CREATE INDEX idx_questions_answered_by ON "questions" (answered_by);
CREATE INDEX idx_questions_course_id ON "questions" (course_id);
CREATE INDEX idx_questions_lesson_id ON "questions" (lesson_id);
CREATE INDEX idx_questions_user_id ON "questions" (user_id);
CREATE INDEX idx_therapy_sessions_pack_id ON "therapy_sessions" (pack_id);
CREATE INDEX idx_therapy_sessions_user_id ON "therapy_sessions" (user_id);
CREATE INDEX idx_blog_status ON blog_posts (status, published_at);
CREATE INDEX idx_snapshots_date ON trends_snapshots (captured_at);
