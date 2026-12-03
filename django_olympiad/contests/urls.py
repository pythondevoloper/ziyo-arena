from django.urls import path

from . import views

app_name = "contests"

urlpatterns = [
    # Ommaviy va o'quvchi marshrutlari
    path("", views.contest_list, name="contest_list"),
    path("musobaqa/<int:pk>/", views.contest_detail, name="contest_detail"),
    path("musobaqa/<int:pk>/kirish/", views.contest_entry, name="contest_entry"),
    path("musobaqa/<int:pk>/tolov/", views.payment_checkout, name="payment_checkout"),
    path("musobaqa/<int:pk>/test/", views.take_contest, name="take_contest"),
    path("musobaqa/<int:pk>/natija/", views.contest_result, name="contest_result"),
    # O'qituvchi autentifikatsiya va boshqaruv paneli
    path("teacher/login/", views.login_view, name="login_view"),
    path("teacher/logout/", views.logout_view, name="logout_view"),
    path("teacher/", views.teacher_dashboard, name="teacher_dashboard"),
    path("teacher/sozlamalar/", views.teacher_credentials, name="teacher_credentials"),
    path("teacher/musobaqa/yaratish/", views.contest_create, name="contest_create"),
    path("teacher/musobaqa/<int:pk>/tahrirlash/", views.contest_update, name="contest_update"),
    path("teacher/musobaqa/<int:pk>/ochirish/", views.contest_delete, name="contest_delete"),
    path("teacher/musobaqa/<int:pk>/savollar/", views.question_manage, name="question_manage"),
    path("teacher/musobaqa/<int:pk>/qatnashchilar/", views.contest_participants, name="contest_participants"),
]
