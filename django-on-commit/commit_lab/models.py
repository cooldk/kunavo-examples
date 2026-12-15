from django.db import models


class Signup(models.Model):
    reference = models.CharField(max_length=40, unique=True)
    topic = models.CharField(max_length=80)
    tip = models.TextField(default="")

    def __str__(self):
        return self.reference
