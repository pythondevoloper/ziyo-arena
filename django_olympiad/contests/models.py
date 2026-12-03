from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Student(models.Model):
    first_name = models.CharField(max_length=80, verbose_name="Ism")
    last_name = models.CharField(max_length=80, verbose_name="Familiya")
    grade = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(11)],
        verbose_name="Sinf (1–11)",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["grade", "last_name", "first_name"]
        verbose_name = "O‘quvchi"
        verbose_name_plural = "O‘quvchilar"

    def __str__(self) -> str:
        return f"{self.first_name} {self.last_name} ({self.grade}-sinf)"

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()


class Contest(models.Model):
    STATUS_ACTIVE = "active"
    STATUS_UPCOMING = "upcoming"
    STATUS_FINISHED = "finished"
    STATUS_CHOICES = [
        (STATUS_ACTIVE, "Faol"),
        (STATUS_UPCOMING, "Kutilayotgan"),
        (STATUS_FINISHED, "Tugagan"),
    ]

    SUBJECT_CHOICES = [
        ("Matematika", "Matematika"),
        ("Informatika", "Informatika"),
        ("Ingliz tili", "Ingliz tili"),
        ("Mantiqiy savollar", "Mantiqiy savollar"),
        ("Fizika", "Fizika"),
        ("Kimyo", "Kimyo"),
        ("Ona tili va adabiyot", "Ona tili va adabiyot"),
    ]

    title = models.CharField(max_length=220, verbose_name="Musobaqa nomi")
    subject = models.CharField(
        max_length=80,
        choices=SUBJECT_CHOICES,
        default="Matematika",
        verbose_name="Fani / yo‘nalishi",
    )
    description = models.TextField(blank=True, verbose_name="Qisqacha tavsif")
    rules = models.TextField(
        default="Har bir ishtirokchi testni bir marta topshiradi.",
        verbose_name="Qoidalar",
    )
    prize_info = models.CharField(
        max_length=255,
        default="Elektron sertifikat va I–III darajali diplom.",
        verbose_name="Mukofot va sertifikat",
    )

    min_grade = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(11)],
        default=5,
        verbose_name="Boshlang‘ich sinf",
    )
    max_grade = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(11)],
        default=9,
        verbose_name="Yakuniy sinf",
    )
    stages_count = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(10)],
        default=1,
        verbose_name="Bosqichlar soni",
    )
    price_uzs = models.PositiveIntegerField(
        default=0,
        verbose_name="Narxi (so‘m, 0 = Bepul)",
    )
    duration_minutes = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(5), MaxValueValidator(300)],
        default=45,
        verbose_name="Davomiyligi (daqiqa)",
    )
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_ACTIVE,
        verbose_name="Holati",
    )

    start_at = models.DateTimeField(null=True, blank=True, verbose_name="Boshlanish vaqti")
    end_at = models.DateTimeField(null=True, blank=True, verbose_name="Tugash vaqti")
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_contests",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Musobaqa"
        verbose_name_plural = "Musobaqalar"

    def clean(self):
        if self.min_grade and self.max_grade and self.min_grade > self.max_grade:
            raise ValidationError("Boshlang‘ich sinf yakuniy sinfdan katta bo‘lishi mumkin emas.")

    def __str__(self) -> str:
        return f"{self.title} ({self.grade_range_label})"

    @property
    def grade_range_label(self) -> str:
        if self.min_grade == self.max_grade:
            return f"{self.min_grade}-sinf"
        return f"{self.min_grade}–{self.max_grade}-sinflar"

    @property
    def is_free(self) -> bool:
        return self.price_uzs == 0

    @property
    def formatted_price(self) -> str:
        if self.price_uzs == 0:
            return "Bepul"
        return f"{self.price_uzs:,}".replace(",", " ") + " so‘m"


class Question(models.Model):
    OPTION_CHOICES = [("A", "A"), ("B", "B"), ("C", "C"), ("D", "D")]

    contest = models.ForeignKey(Contest, on_delete=models.CASCADE, related_name="questions")
    stage_number = models.PositiveSmallIntegerField(default=1, verbose_name="Bosqich")
    order = models.PositiveSmallIntegerField(default=1, verbose_name="Tartib raqami")
    text = models.TextField(verbose_name="Savol matni")
    option_a = models.CharField(max_length=255, verbose_name="A variant")
    option_b = models.CharField(max_length=255, verbose_name="B variant")
    option_c = models.CharField(max_length=255, verbose_name="C variant")
    option_d = models.CharField(max_length=255, verbose_name="D variant")
    correct_option = models.CharField(max_length=1, choices=OPTION_CHOICES, verbose_name="To‘g‘ri javob")
    points = models.PositiveSmallIntegerField(default=5, verbose_name="Ball")

    class Meta:
        ordering = ["stage_number", "order", "id"]
        verbose_name = "Savol"
        verbose_name_plural = "Savollar"

    def __str__(self) -> str:
        return f"{self.contest.title} — {self.stage_number}-bosqich #{self.order}"


class ContestRegistration(models.Model):
    PAY_FREE = "free"
    PAY_PENDING = "pending"
    PAY_PAID = "paid"
    PAYMENT_STATUS_CHOICES = [
        (PAY_FREE, "Bepul"),
        (PAY_PENDING, "To‘lov kutilmoqda"),
        (PAY_PAID, "To‘langan"),
    ]

    contest = models.ForeignKey(Contest, on_delete=models.CASCADE, related_name="registrations")
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="registrations")
    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default=PAY_FREE,
        verbose_name="To‘lov holati",
    )
    receipt_code = models.CharField(max_length=64, blank=True, verbose_name="Kvitansiya kodi")
    registered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("contest", "student")
        ordering = ["-registered_at"]
        verbose_name = "Ariza va to‘lov"
        verbose_name_plural = "Arizalar va to‘lovlar"

    @property
    def can_take_test(self) -> bool:
        return self.payment_status in (self.PAY_FREE, self.PAY_PAID)


class Attempt(models.Model):
    contest = models.ForeignKey(Contest, on_delete=models.CASCADE, related_name="attempts")
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="attempts")
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    score = models.PositiveIntegerField(default=0, verbose_name="Ball")
    max_score = models.PositiveIntegerField(default=0, verbose_name="Maksimal ball")
    duration_seconds = models.PositiveIntegerField(default=0, verbose_name="Sarflangan vaqt (soniya)")
    is_submitted = models.BooleanField(default=False, verbose_name="Yakunlangan")
    answers_json = models.JSONField(default=dict, blank=True)

    class Meta:
        unique_together = ("contest", "student")
        ordering = ["-score", "duration_seconds", "finished_at"]
        verbose_name = "Natija"
        verbose_name_plural = "Natijalar"

    @property
    def formatted_duration(self) -> str:
        mins, secs = divmod(self.duration_seconds, 60)
        return f"{mins:02d}:{secs:02d}"
