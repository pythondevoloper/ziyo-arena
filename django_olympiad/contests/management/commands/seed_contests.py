from datetime import timedelta

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.utils import timezone

from contests.models import Attempt, Contest, ContestRegistration, Question, Student


class Command(BaseCommand):
    help = "Namuna o'qituvchi, o'quvchilar, musobaqalar va savollarni SQLite bazasiga yuklaydi."

    def handle(self, *args, **options):
        teacher, _ = User.objects.get_or_create(
            username="ustoz",
            defaults={
                "first_name": "Dilshod",
                "last_name": "Karimov",
                "is_staff": True,
                "is_superuser": True,
            },
        )
        teacher.set_password("ustoz123")
        teacher.save()

        students_seed = [
            ("Ali", "Valiyev", 8),
            ("Madina", "Tursunova", 7),
            ("Jasur", "Qodirov", 10),
            ("Sevara", "Toshmatova", 9),
        ]
        student_objs = []
        for fn, ln, gr in students_seed:
            st, _ = Student.objects.get_or_create(first_name=fn, last_name=ln, grade=gr)
            student_objs.append(st)

        now = timezone.now()
        math_contest, _ = Contest.objects.get_or_create(
            title="Matematika Bahorgi Respublika Kubogi",
            defaults={
                "subject": "Matematika",
                "description": "Algebra, geometriya va mantiqiy masalalar bo‘yicha 2 bosqichli sinov.",
                "rules": "Har bir o‘quvchi testni faqat bir marta topshirishi mumkin. Kalkulyator taqiqlanadi.",
                "prize_info": "1–3-o‘rinlarga diplom va elektron sertifikat.",
                "min_grade": 6,
                "max_grade": 9,
                "stages_count": 2,
                "price_uzs": 0,
                "duration_minutes": 45,
                "status": Contest.STATUS_ACTIVE,
                "start_at": now - timedelta(days=1),
                "end_at": now + timedelta(days=7),
                "created_by": teacher,
            },
        )

        if not math_contest.questions.exists():
            sample_qs = [
                (1, 1, "Agar 3x + 7 = 28 bo‘lsa, x ning qiymatini toping.", "5", "6", "7", "8", "C", 5),
                (1, 2, "To‘g‘ri burchakli uchburchakning katetlari 6 sm va 8 sm. Gipotenuzani toping.", "10 sm", "12 sm", "14 sm", "9 sm", "A", 5),
                (2, 3, "1 dan 20 gacha bo‘lgan tub sonlar nechta?", "7 ta", "8 ta", "9 ta", "6 ta", "B", 10),
                (2, 4, "Soat 14:30 da soat va minut millari orasidagi burchak necha gradus?", "90°", "105°", "115°", "120°", "B", 10),
            ]
            for st, ord_n, txt, a, b, c, d, corr, pts in sample_qs:
                Question.objects.create(
                    contest=math_contest,
                    stage_number=st,
                    order=ord_n,
                    text=txt,
                    option_a=a,
                    option_b=b,
                    option_c=c,
                    option_d=d,
                    correct_option=corr,
                    points=pts,
                )

        info_contest, _ = Contest.objects.get_or_create(
            title="Informatika va Algoritmlar Grand-Prisi",
            defaults={
                "subject": "Informatika",
                "description": "Sanoq sistemalari, Python va algoritmlar murakkabligi bo‘yicha bellashuv.",
                "rules": "Musobaqa pullik. To‘lov tasdiqlangach test ochiladi.",
                "prize_info": "G‘oliblarga IT-markaz granti va sertifikat.",
                "min_grade": 8,
                "max_grade": 11,
                "stages_count": 2,
                "price_uzs": 15000,
                "duration_minutes": 60,
                "status": Contest.STATUS_ACTIVE,
                "start_at": now - timedelta(hours=5),
                "end_at": now + timedelta(days=5),
                "created_by": teacher,
            },
        )

        if not info_contest.questions.exists():
            info_qs = [
                (1, 1, "Ikkilik sanoq sistemasidagi 10110 soni o‘nlikda nechaga teng?", "20", "22", "24", "18", "B", 10),
                (1, 2, "Python tilida list oxiriga element qo‘shadigan metod qaysi?", "add()", "push()", "append()", "insert_end()", "C", 10),
                (2, 3, "Binary Search algoritmining vaqt murakkabligi qanday?", "O(n)", "O(log n)", "O(n log n)", "O(1)", "B", 15),
            ]
            for st, ord_n, txt, a, b, c, d, corr, pts in info_qs:
                Question.objects.create(
                    contest=info_contest,
                    stage_number=st,
                    order=ord_n,
                    text=txt,
                    option_a=a,
                    option_b=b,
                    option_c=c,
                    option_d=d,
                    correct_option=corr,
                    points=pts,
                )

        Contest.objects.get_or_create(
            title="Ingliz tili: Academic Challenge",
            defaults={
                "subject": "Ingliz tili",
                "description": "Grammatika va so‘z boyligi bo‘yicha bosqichli bellashuv.",
                "rules": "Lug‘atdan foydalanish mumkin emas.",
                "prize_info": "Barcha ishtirokchilarga elektron sertifikat.",
                "min_grade": 5,
                "max_grade": 8,
                "stages_count": 1,
                "price_uzs": 10000,
                "duration_minutes": 40,
                "status": Contest.STATUS_UPCOMING,
                "start_at": now + timedelta(days=3),
                "end_at": now + timedelta(days=10),
                "created_by": teacher,
            },
        )

        ContestRegistration.objects.get_or_create(
            contest=math_contest, student=student_objs[1], defaults={"payment_status": ContestRegistration.PAY_FREE}
        )
        Attempt.objects.get_or_create(
            contest=math_contest,
            student=student_objs[1],
            defaults={"score": 30, "max_score": 30, "duration_seconds": 740, "is_submitted": True, "finished_at": now},
        )

        self.stdout.write(self.style.SUCCESS("Namuna ma'lumotlar muvaffaqiyatli yuklandi!"))
        self.stdout.write("O'qituvchi login: ustoz / parol: ustoz123")
