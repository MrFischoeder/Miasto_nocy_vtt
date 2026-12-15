"""Zamienia surowe zrzuty z tools/samouczek/out/shots/ na lekkie JPG do public/samouczek/.
Długie strony przycina od góry (maks. wysokość = 1,1 × szerokość), szerokość zmniejsza do 1000 px."""
import glob, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'out', 'shots')
DST = os.path.join(HERE, '..', '..', 'public', 'samouczek')
os.makedirs(DST, exist_ok=True)
# pliki, które samouczek pokazuje (reszta zrzutów zostaje tylko w out/)
USE = ['login', 'pokaz', 'lobby', 'zaproszenie', 'kreator-1', 'kreator-2', 'kreator-3', 'kreator-4', 'kreator-5', 'karta-podglad', 'karta', 'bron', 'strzal', 'strzal-wynik', 'poscig-nowy', 'poscig-wybor', 'poscig-mg', 'poscig-wynik', 'bilans', 'pojazdy', 'zabezpieczenia-projekt', 'zabezpieczenia', 'zabezpieczenia-reczna',
       'kosci', 'ekran-mg', 'mapa-mg', 'mgla-mg', 'mgla-gracz', 'linijka-ping', 'inicjatywa', 'walka', 'walka-mapa', 'testy',
       'ksiega', 'katalog', 'rozdaj', 'zestaw', 'baza', 'handout-form', 'handout-okno', 'teczka', 'czat', 'przygoda', 'npc', 'npcgen', 'relacje', 'swiat', 'notatki',
       'kampania', 'zapros', 'telefon']
total = 0
for n in USE:
    f = os.path.join(SRC, n + '.png')
    if not os.path.exists(f):
        print('brak', n); continue
    im = Image.open(f).convert('RGB')
    w, h = im.size
    mh = int(w * (1.6 if n in ('telefon', 'kosci', 'czat', 'handout-form') else 2.2 if n in ('zabezpieczenia-projekt', 'zabezpieczenia-reczna') else 1.1))
    if h > mh: im = im.crop((0, 0, w, mh))
    if im.width > 1000: im = im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS)
    o = os.path.join(DST, n + '.jpg')
    im.save(o, 'JPEG', quality=78, optimize=True, progressive=True)
    total += os.path.getsize(o)
print('razem', round(total / 1024), 'KB')
