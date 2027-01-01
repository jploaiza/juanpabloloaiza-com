CREATE TRIGGER trg_lesson_progress_monotonic AFTER UPDATE ON lesson_progress
WHEN (OLD.is_completed = 1 AND NEW.is_completed = 0) OR (OLD.completed_at IS NOT NULL AND NEW.completed_at IS NULL)
BEGIN
  UPDATE lesson_progress SET is_completed = max(NEW.is_completed, OLD.is_completed),
    completed_at = coalesce(NEW.completed_at, OLD.completed_at) WHERE id = NEW.id;
END;
CREATE TRIGGER trg_trim_reminder_run_logs AFTER INSERT ON reminder_run_logs
BEGIN
  DELETE FROM reminder_run_logs WHERE id IN (
    SELECT id FROM reminder_run_logs ORDER BY run_at DESC LIMIT -1 OFFSET 500);
END;
