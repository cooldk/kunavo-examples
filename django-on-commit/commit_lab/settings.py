"""Settings for the in-memory test runner only."""

SECRET_KEY = "local-django-test-runner-only"
INSTALLED_APPS = ["commit_lab"]
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
