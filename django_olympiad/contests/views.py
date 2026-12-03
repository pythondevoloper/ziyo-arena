from functools import wraps
import uuid

from django.contrib import messages
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone

from .forms import (
    ContestEntryForm,
    ContestForm,
    PaymentConfirmForm,
    QuestionForm,
    StudentCreateForm,
    TeacherCredentialsForm,
)
from .models import Attempt, Contest, ContestRegistration, Question, Student


def teacher_required(view_func):
    """Faqat autentifikatsiyadan o'tgan o'qituvchilar (/teacher/...) kirishini ta'minlaydi."""

    @wraps(view_func)
    @login_required(login_url="contests:login_view")
    def _wrapped(request, *args, **kwargs):
        if not (request.user.is_staff or request.user.is_superuser):
            messages.error(request, "Ushbu bo‘lim faqat o‘qituvchilar uchun.")
            return redirect("contests:contest_list")
        return view_func(request, *args, **kwargs)

    return _wrapped


def login_view(request):
    if request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser):
        return redirect("contests:teacher_dashboard")

    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")
        user = authenticate(request, username=username, password=password)
        if user is not None and (user.is_staff or user.is_superuser):
            login(request, user)
            messages.success(request, "O‘qituvchi paneliga xush kelibsiz!")
            next_url = request.POST.get("next") or request.GET.get("next")
            return redirect(next_url or "contests:teacher_dashboard")
        messages.error(request, "Login yoki parol noto‘g‘ri, yoxud o‘qituvchi huquqi mavjud emas.")

    return render(request, "contests/teacher_login.html")


def logout_view(request):
    logout(request)
    messages.info(request, "Tizimdan chiqdingiz.")
    return redirect("contests:contest_list")


def contest_list(request):
    status_filter = request.GET.get("status", "all")
    grade_filter = request.GET.get("grade", "")
    subject_filter = request.GET.get("subject", "")
    query = request.GET.get("q", "").strip()

    contests = Contest.objects.annotate(
        q_count=Count("questions", distinct=True),
        attempts_count=Count("attempts", filter=Q(attempts__is_submitted=True), distinct=True),
    )

    if status_filter in (Contest.STATUS_ACTIVE, Contest.STATUS_UPCOMING, Contest.STATUS_FINISHED):
        contests = contests.filter(status=status_filter)
    if grade_filter.isdigit():
        g = int(grade_filter)
        contests = contests.filter(min_grade__lte=g, max_grade__gte=g)
    if subject_filter:
        contests = contests.filter(subject=subject_filter)
    if query:
        contests = contests.filter(Q(title__icontains=query) | Q(subject__icontains=query))

    return render(
        request,
        "contests/contest_list.html",
        {
            "contests": contests,
            "status_filter": status_filter,
            "grade_filter": grade_filter,
            "subject_filter": subject_filter,
            "query": query,
            "grades": range(1, 12),
            "subjects": [s[0] for s in Contest.SUBJECT_CHOICES],
        },
    )


def contest_detail(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    form = ContestEntryForm()
    leaderboard = (
        Attempt.objects.filter(contest=contest, is_submitted=True)
        .select_related("student")
        .order_by("-score", "duration_seconds", "finished_at")
    )
    return render(
        request,
        "contests/contest_detail.html",
        {
            "contest": contest,
            "form": form,
            "leaderboard": leaderboard,
            "questions_total": contest.questions.count(),
        },
    )


def contest_entry(request, pk):
    """
    O'quvchi testga kirishi:
    1-tekshiruv: Student jadvalidan (first_name, last_name, grade) bo'yicha qidirish (case-insensitive).
    2-tekshiruv: min_grade <= student.grade <= max_grade sharti.
    3-tekshiruv: Pullik musobaqa bo'lsa, to'lov holatini tekshirish/tasdiqlash.
    """
    contest = get_object_or_404(Contest, pk=pk)
    if request.method != "POST":
        return redirect("contests:contest_detail", pk=contest.pk)

    form = ContestEntryForm(request.POST)
    if not form.is_valid():
        leaderboard = Attempt.objects.filter(contest=contest, is_submitted=True).select_related("student")
        return render(
            request,
            "contests/contest_detail.html",
            {"contest": contest, "form": form, "leaderboard": leaderboard, "questions_total": contest.questions.count()},
        )

    first_name = form.cleaned_data["first_name"].strip()
    last_name = form.cleaned_data["last_name"].strip()
    grade = int(form.cleaned_data["grade"])

    # 1-tekshiruv: O'qituvchi bazasida o'quvchi bor-yo'qligini tekshirish
    student = Student.objects.filter(
        first_name__iexact=first_name,
        last_name__iexact=last_name,
        grade=grade,
    ).first()

    if student is None:
        messages.error(request, "Sizning ism, familiya va sinfingiz o‘qituvchi bazasida topilmadi.")
        leaderboard = Attempt.objects.filter(contest=contest, is_submitted=True).select_related("student")
        return render(
            request,
            "contests/contest_detail.html",
            {"contest": contest, "form": form, "leaderboard": leaderboard, "questions_total": contest.questions.count()},
        )

    # 2-tekshiruv: O'quvchi sinfi musobaqa oralig'iga mos kelishini tekshirish
    if not (contest.min_grade <= student.grade <= contest.max_grade):
        messages.error(
            request,
            f"Ushbu musobaqa faqat {contest.min_grade}–{contest.max_grade}-sinflar uchun. "
            f"Sizning sinfingiz ({student.grade}-sinf) mos kelmaydi.",
        )
        leaderboard = Attempt.objects.filter(contest=contest, is_submitted=True).select_related("student")
        return render(
            request,
            "contests/contest_detail.html",
            {"contest": contest, "form": form, "leaderboard": leaderboard, "questions_total": contest.questions.count()},
        )

    if contest.status != Contest.STATUS_ACTIVE:
        messages.error(request, f"Musobaqa hozir '{contest.get_status_display()}' holatda. Faqat faol musobaqada test ishlash mumkin.")
        return redirect("contests:contest_detail", pk=contest.pk)

    # Sessiyaga tasdiqlangan o'quvchini yozish
    request.session["verified_student_id"] = student.id

    # Ariza va to'lov holatini yaratish/olish
    default_pay = ContestRegistration.PAY_FREE if contest.is_free else ContestRegistration.PAY_PENDING
    registration, _ = ContestRegistration.objects.get_or_create(
        contest=contest,
        student=student,
        defaults={"payment_status": default_pay},
    )

    if not registration.can_take_test:
        messages.info(request, "Musobaqa pullik. Testni boshlashdan avval to‘lovni tasdiqlang.")
        return redirect("contests:payment_checkout", pk=contest.pk)

    return redirect("contests:take_contest", pk=contest.pk)


def payment_checkout(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    student_id = request.session.get("verified_student_id")
    if not student_id:
        messages.error(request, "Avval ism, familiya va sinfingizni kiriting.")
        return redirect("contests:contest_detail", pk=contest.pk)

    student = get_object_or_404(Student, pk=student_id)
    registration = get_object_or_404(ContestRegistration, contest=contest, student=student)

    if registration.can_take_test:
        return redirect("contests:take_contest", pk=contest.pk)

    if request.method == "POST":
        form = PaymentConfirmForm(request.POST)
        if form.is_valid():
            method = form.cleaned_data["method"]
            code = form.cleaned_data["receipt_code"].strip() or f"{method.upper()}-{uuid.uuid4().hex[:6].upper()}"
            registration.receipt_code = code
            registration.payment_status = ContestRegistration.PAY_PAID
            registration.save()
            messages.success(request, f"To‘lov tasdiqlandi ({code}). Endi testni boshlashingiz mumkin!")
            return redirect("contests:take_contest", pk=contest.pk)
    else:
        form = PaymentConfirmForm()

    return render(
        request,
        "contests/payment_checkout.html",
        {"contest": contest, "student": student, "registration": registration, "form": form},
    )


def take_contest(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    student_id = request.session.get("verified_student_id")
    if not student_id:
        messages.error(request, "Testga kirish uchun avval ism, familiya va sinfingizni tasdiqlang.")
        return redirect("contests:contest_detail", pk=contest.pk)

    student = Student.objects.filter(pk=student_id).first()
    if student is None:
        messages.error(request, "Sizning ism, familiya va sinfingiz o‘qituvchi bazasida topilmadi.")
        return redirect("contests:contest_detail", pk=contest.pk)

    if not (contest.min_grade <= student.grade <= contest.max_grade):
        messages.error(
            request,
            f"Ushbu musobaqa faqat {contest.min_grade}–{contest.max_grade}-sinflar uchun. "
            f"Sizning sinfingiz ({student.grade}-sinf) mos kelmaydi.",
        )
        return redirect("contests:contest_detail", pk=contest.pk)

    registration = ContestRegistration.objects.filter(contest=contest, student=student).first()
    if not registration or not registration.can_take_test:
        return redirect("contests:payment_checkout", pk=contest.pk)

    attempt, _ = Attempt.objects.get_or_create(contest=contest, student=student)
    if attempt.is_submitted:
        return redirect("contests:contest_result", pk=contest.pk)

    questions = contest.questions.all()

    if request.method == "POST":
        answers = {}
        score = 0
        max_score = 0
        for q in questions:
            max_score += q.points
            chosen = request.POST.get(f"question_{q.id}", "")
            answers[str(q.id)] = chosen
            if chosen == q.correct_option:
                score += q.points

        now = timezone.now()
        elapsed = int((now - attempt.started_at).total_seconds())
        attempt.answers_json = answers
        attempt.score = score
        attempt.max_score = max_score
        attempt.finished_at = now
        attempt.duration_seconds = max(1, min(elapsed, contest.duration_minutes * 60))
        attempt.is_submitted = True
        attempt.save()

        messages.success(request, "Javoblaringiz saqlandi! Natijangiz reyting jadvaliga qo‘shildi.")
        return redirect("contests:contest_result", pk=contest.pk)

    elapsed_seconds = int((timezone.now() - attempt.started_at).total_seconds())
    remaining_seconds = max(0, contest.duration_minutes * 60 - elapsed_seconds)

    return render(
        request,
        "contests/take_contest.html",
        {
            "contest": contest,
            "student": student,
            "questions": questions,
            "remaining_seconds": remaining_seconds,
        },
    )


def contest_result(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    student_id = request.session.get("verified_student_id")
    if not student_id:
        return redirect("contests:contest_detail", pk=contest.pk)

    student = get_object_or_404(Student, pk=student_id)
    attempt = get_object_or_404(Attempt, contest=contest, student=student, is_submitted=True)
    leaderboard = (
        Attempt.objects.filter(contest=contest, is_submitted=True)
        .select_related("student")
        .order_by("-score", "duration_seconds", "finished_at")
    )
    ids = list(leaderboard.values_list("id", flat=True))
    rank = ids.index(attempt.id) + 1 if attempt.id in ids else 1

    return render(
        request,
        "contests/contest_result.html",
        {
            "contest": contest,
            "student": student,
            "attempt": attempt,
            "rank": rank,
            "leaderboard": leaderboard,
        },
    )


# ----------------- O'QITUVCHI / ADMIN PANELI -----------------


@teacher_required
def teacher_dashboard(request):
    student_form = StudentCreateForm()
    if request.method == "POST" and "add_student" in request.POST:
        student_form = StudentCreateForm(request.POST)
        if student_form.is_valid():
            fn = student_form.cleaned_data["first_name"].strip()
            ln = student_form.cleaned_data["last_name"].strip()
            gr = student_form.cleaned_data["grade"]
            exists = Student.objects.filter(first_name__iexact=fn, last_name__iexact=ln, grade=gr).exists()
            if exists:
                messages.warning(request, "Bu ism, familiya va sinfdagi o‘quvchi bazada allaqachon mavjud.")
            else:
                Student.objects.create(first_name=fn, last_name=ln, grade=gr)
                messages.success(request, f"{fn} {ln} ({gr}-sinf) bazaga qo‘shildi.")
            return redirect("contests:teacher_dashboard")

    if request.method == "POST" and "delete_student_id" in request.POST:
        sid = request.POST.get("delete_student_id")
        Student.objects.filter(pk=sid).delete()
        messages.success(request, "O‘quvchi bazadan o‘chirildi.")
        return redirect("contests:teacher_dashboard")

    if request.method == "POST" and "delete_attempt_id" in request.POST:
        aid = request.POST.get("delete_attempt_id")
        Attempt.objects.filter(pk=aid).delete()
        messages.success(request, "Test natijasi o‘chirildi.")
        return redirect("contests:teacher_dashboard")

    contests = Contest.objects.annotate(
        q_count=Count("questions", distinct=True),
        reg_count=Count("registrations", distinct=True),
        att_count=Count("attempts", filter=Q(attempts__is_submitted=True), distinct=True),
    )
    students = Student.objects.all()
    recent_results = (
        Attempt.objects.filter(is_submitted=True)
        .select_related("contest", "student")
        .order_by("-finished_at")[:25]
    )

    return render(
        request,
        "contests/teacher_dashboard.html",
        {
            "contests": contests,
            "students": students,
            "student_form": student_form,
            "recent_results": recent_results,
        },
    )


@teacher_required
def contest_create(request):
    if request.method == "POST":
        form = ContestForm(request.POST)
        if form.is_valid():
            contest = form.save(commit=False)
            contest.created_by = request.user
            contest.save()
            messages.success(request, "Musobaqa yaratildi. Endi savollar qo‘shishingiz mumkin.")
            return redirect("contests:question_manage", pk=contest.pk)
    else:
        form = ContestForm()
    return render(request, "contests/contest_form.html", {"form": form, "is_edit": False})


@teacher_required
def contest_update(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    if request.method == "POST":
        form = ContestForm(request.POST, instance=contest)
        if form.is_valid():
            form.save()
            messages.success(request, "Musobaqa ma’lumotlari yangilandi.")
            return redirect("contests:teacher_dashboard")
    else:
        form = ContestForm(instance=contest)
    return render(
        request,
        "contests/contest_form.html",
        {"form": form, "contest": contest, "is_edit": True},
    )


@teacher_required
def contest_delete(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    if request.method == "POST":
        contest.delete()
        messages.success(request, "Musobaqa o‘chirildi.")
    return redirect("contests:teacher_dashboard")


@teacher_required
def question_manage(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    questions = contest.questions.all()

    if request.method == "POST":
        if "delete_question_id" in request.POST:
            q_id = request.POST.get("delete_question_id")
            Question.objects.filter(pk=q_id, contest=contest).delete()
            messages.success(request, "Savol o‘chirildi.")
            return redirect("contests:question_manage", pk=contest.pk)

        form = QuestionForm(request.POST)
        if form.is_valid():
            question = form.save(commit=False)
            question.contest = contest
            question.save()
            messages.success(request, "Yangi savol qo‘shildi.")
            return redirect("contests:question_manage", pk=contest.pk)
    else:
        form = QuestionForm(initial={"order": questions.count() + 1})

    return render(
        request,
        "contests/question_manage.html",
        {"contest": contest, "questions": questions, "form": form},
    )


@teacher_required
def contest_participants(request, pk):
    contest = get_object_or_404(Contest, pk=pk)
    if request.method == "POST":
        reg_id = request.POST.get("registration_id")
        new_status = request.POST.get("payment_status")
        reg = get_object_or_404(ContestRegistration, pk=reg_id, contest=contest)
        if new_status in (ContestRegistration.PAY_FREE, ContestRegistration.PAY_PENDING, ContestRegistration.PAY_PAID):
            reg.payment_status = new_status
            reg.save()
            messages.success(request, "To‘lov holati yangilandi.")
        return redirect("contests:contest_participants", pk=contest.pk)

    registrations = ContestRegistration.objects.filter(contest=contest).select_related("student")
    attempts_by_student = {
        a.student_id: a
        for a in Attempt.objects.filter(contest=contest, is_submitted=True).select_related("student")
    }
    rows = [
        {"registration": reg, "attempt": attempts_by_student.get(reg.student_id)}
        for reg in registrations
    ]

    return render(
        request,
        "contests/contest_participants.html",
        {"contest": contest, "rows": rows},
    )


@teacher_required
def teacher_credentials(request):
    if request.method == "POST":
        form = TeacherCredentialsForm(request.user, request.POST)
        if form.is_valid():
            new_username = form.cleaned_data["new_username"].strip()
            if (
                new_username != request.user.username
                and User.objects.filter(username=new_username).exclude(pk=request.user.pk).exists()
            ):
                form.add_error("new_username", "Bu login allaqachon band.")
            else:
                request.user.username = new_username
                new_pw = form.cleaned_data.get("new_password")
                if new_pw:
                    request.user.set_password(new_pw)
                request.user.save()
                update_session_auth_hash(request, request.user)
                messages.success(request, "O‘qituvchi logini va paroli muvaffaqiyatli yangilandi.")
                return redirect("contests:teacher_dashboard")
    else:
        form = TeacherCredentialsForm(request.user, initial={"new_username": request.user.username})

    return render(request, "contests/teacher_credentials.html", {"form": form})

