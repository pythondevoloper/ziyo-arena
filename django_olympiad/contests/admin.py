from django.contrib import admin

from .models import Attempt, Contest, ContestRegistration, Question, Student


class QuestionInline(admin.TabularInline):
    model = Question
    extra = 1
    fields = ("stage_number", "order", "text", "option_a", "option_b", "option_c", "option_d", "correct_option", "points")


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ("first_name", "last_name", "grade", "created_at")
    list_filter = ("grade",)
    search_fields = ("first_name", "last_name")


@admin.register(Contest)
class ContestAdmin(admin.ModelAdmin):
    list_display = ("title", "subject", "grade_range_label", "stages_count", "formatted_price", "duration_minutes", "status")
    list_filter = ("status", "subject", "min_grade", "max_grade")
    search_fields = ("title", "subject")
    inlines = [QuestionInline]


@admin.register(ContestRegistration)
class ContestRegistrationAdmin(admin.ModelAdmin):
    list_display = ("student", "contest", "payment_status", "receipt_code", "registered_at")
    list_filter = ("payment_status", "contest")


@admin.register(Attempt)
class AttemptAdmin(admin.ModelAdmin):
    list_display = ("student", "contest", "score", "max_score", "formatted_duration", "is_submitted")
    list_filter = ("is_submitted", "contest")
