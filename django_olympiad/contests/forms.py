from django import forms

from .models import Contest, Question, Student


INPUT_CLS = (
    "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm "
    "text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
)


class StudentCreateForm(forms.ModelForm):
    grade = forms.TypedChoiceField(
        choices=[(i, f"{i}-sinf") for i in range(1, 12)],
        coerce=int,
        label="Sinfi",
        widget=forms.Select(attrs={"class": INPUT_CLS}),
    )

    class Meta:
        model = Student
        fields = ["first_name", "last_name", "grade"]
        widgets = {
            "first_name": forms.TextInput(attrs={"class": INPUT_CLS, "placeholder": "Ism"}),
            "last_name": forms.TextInput(attrs={"class": INPUT_CLS, "placeholder": "Familiya"}),
        }


class ContestEntryForm(forms.Form):
    first_name = forms.CharField(
        max_length=80,
        label="Ismingiz",
        widget=forms.TextInput(attrs={"class": INPUT_CLS, "placeholder": "Masalan: Ali"}),
    )
    last_name = forms.CharField(
        max_length=80,
        label="Familiyangiz",
        widget=forms.TextInput(attrs={"class": INPUT_CLS, "placeholder": "Masalan: Valiyev"}),
    )
    grade = forms.TypedChoiceField(
        choices=[(i, f"{i}-sinf") for i in range(1, 12)],
        coerce=int,
        label="Sinfingiz",
        widget=forms.Select(attrs={"class": INPUT_CLS}),
    )


class ContestForm(forms.ModelForm):
    class Meta:
        model = Contest
        fields = [
            "title",
            "subject",
            "description",
            "min_grade",
            "max_grade",
            "stages_count",
            "price_uzs",
            "duration_minutes",
            "status",
            "start_at",
            "end_at",
            "rules",
            "prize_info",
        ]
        widgets = {
            "title": forms.TextInput(attrs={"class": INPUT_CLS, "placeholder": "Musobaqa nomi"}),
            "subject": forms.Select(attrs={"class": INPUT_CLS}),
            "description": forms.Textarea(attrs={"class": INPUT_CLS, "rows": 2}),
            "min_grade": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 1, "max": 11}),
            "max_grade": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 1, "max": 11}),
            "stages_count": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 1, "max": 10}),
            "price_uzs": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 0, "step": 1000}),
            "duration_minutes": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 5, "max": 300}),
            "status": forms.Select(attrs={"class": INPUT_CLS}),
            "start_at": forms.DateTimeInput(attrs={"class": INPUT_CLS, "type": "datetime-local"}, format="%Y-%m-%dT%H:%M"),
            "end_at": forms.DateTimeInput(attrs={"class": INPUT_CLS, "type": "datetime-local"}, format="%Y-%m-%dT%H:%M"),
            "rules": forms.Textarea(attrs={"class": INPUT_CLS, "rows": 3}),
            "prize_info": forms.TextInput(attrs={"class": INPUT_CLS}),
        }


class QuestionForm(forms.ModelForm):
    class Meta:
        model = Question
        fields = [
            "stage_number",
            "order",
            "text",
            "option_a",
            "option_b",
            "option_c",
            "option_d",
            "correct_option",
            "points",
        ]
        widgets = {
            "stage_number": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 1}),
            "order": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 1}),
            "text": forms.Textarea(attrs={"class": INPUT_CLS, "rows": 3}),
            "option_a": forms.TextInput(attrs={"class": INPUT_CLS}),
            "option_b": forms.TextInput(attrs={"class": INPUT_CLS}),
            "option_c": forms.TextInput(attrs={"class": INPUT_CLS}),
            "option_d": forms.TextInput(attrs={"class": INPUT_CLS}),
            "correct_option": forms.Select(attrs={"class": INPUT_CLS}),
            "points": forms.NumberInput(attrs={"class": INPUT_CLS, "min": 1}),
        }


class PaymentConfirmForm(forms.Form):
    METHOD_CHOICES = [
        ("Payme", "Payme orqali tezkor to‘lov"),
        ("Click", "Click orqali to‘lov"),
        ("Kvitansiya", "Bank kvitansiyasi raqami"),
    ]
    method = forms.ChoiceField(choices=METHOD_CHOICES, label="To‘lov usuli", widget=forms.Select(attrs={"class": INPUT_CLS}))
    receipt_code = forms.CharField(
        max_length=64,
        required=False,
        label="Kvitansiya kodi",
        widget=forms.TextInput(attrs={"class": INPUT_CLS, "placeholder": "Masalan: PAY-48291"}),
    )


class TeacherCredentialsForm(forms.Form):
    current_password = forms.CharField(
        label="Joriy parol",
        widget=forms.PasswordInput(attrs={"class": INPUT_CLS, "placeholder": "••••••••"}),
    )
    new_username = forms.CharField(
        min_length=3,
        max_length=80,
        label="Yangi login (username)",
        widget=forms.TextInput(attrs={"class": INPUT_CLS}),
    )
    new_password = forms.CharField(
        required=False,
        min_length=4,
        label="Yangi parol (o‘zgartirmaslik uchun bo‘sh qoldiring)",
        widget=forms.PasswordInput(attrs={"class": INPUT_CLS, "placeholder": "Kamida 4 ta belgi"}),
    )
    confirm_password = forms.CharField(
        required=False,
        label="Yangi parolni takrorlang",
        widget=forms.PasswordInput(attrs={"class": INPUT_CLS, "placeholder": "••••••••"}),
    )

    def __init__(self, user, *args, **kwargs):
        self.user = user
        super().__init__(*args, **kwargs)

    def clean_current_password(self):
        pw = self.cleaned_data["current_password"]
        if not self.user.check_password(pw):
            raise forms.ValidationError("Joriy parol noto‘g‘ri.")
        return pw

    def clean(self):
        cleaned = super().clean()
        np1 = cleaned.get("new_password")
        np2 = cleaned.get("confirm_password")
        if np1 and np1 != np2:
            self.add_error("confirm_password", "Yangi parol va tasdiqlash paroli mos emas.")
        return cleaned

