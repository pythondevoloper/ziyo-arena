# Kelajak Markazi Olimpiadasi — Django Maktab Olimpiadalari Platformasi

## Ishga tushirish (SQLite bilan)

```bash
cd django_olympiad
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

python manage.py makemigrations contests
python manage.py migrate
python manage.py seed_contests
python manage.py runserver
```

## Kirish ma’lumotlari
- **O‘qituvchi login (`/teacher/login/`)**: `ustoz` / parol: `ustoz123`
- **Bazada mavjud namuna o‘quvchilar**:
  - `Ali` `Valiyev` (`8-sinf`)
  - `Madina` `Tursunova` (`7-sinf`)
  - `Jasur` `Qodirov` (`10-sinf`)
  - `Sevara` `Toshmatova` (`9-sinf`)
