"""Generate one short onboarding tip for a new signup."""

from functools import partial

from django.db import transaction

from .models import Signup


@transaction.atomic
def register(reference, topic, sdk):
    signup, created = Signup.objects.get_or_create(
        reference=reference, defaults={"topic": topic}
    )
    if created:
        schedule_tip(signup, sdk)
    return signup.pk


def schedule_tip(signup, sdk):
    # Capture this value now, even if the Python object changes later.
    transaction.on_commit(partial(write_tip, signup.pk, signup.topic, sdk))


def write_tip(pk, topic, sdk):
    reply = sdk.chat.completions.create(
        model="lab-model",
        messages=[{"role": "user", "content": f"Give one tip about {topic}."}],
    )
    text = reply.choices[0].message.content
    if not text:
        raise ValueError("Expected a text completion")
    Signup.objects.filter(pk=pk).update(tip=text)
