# IT-biztonsági és adatvédelmi audit

A weboldal (kuperta.hu) és a belső portál (portal.kuperta.hu) ellenőrzése. Szempontrendszer:
OWASP Top 10, valamint a GDPR és a NAIH ajánlásai. A műszaki védelmek teljes listája a
[README](../README.md#biztonsági-megoldások-a-dokumentáció-it-biztonsági-fejezetéhez) táblázatában van.

## 1. Funkcionális és biztonsági tesztek

Végrehajtva a futó API-n, demó adatokkal (10 ügyfél, 16 ajánlat, 24 költség, 4 érdeklődés).

| Vizsgálat | Próba | Eredmény |
|---|---|---|
| Hozzáférés-szabályozás | Belső végpontok (`/clients`, `/quotes`, `/expenses`, `/dashboard`, `/inquiries`, `/services`) bejelentkezés nélkül | Mind **401** ✔ |
| Hozzáférés-szabályozás | Portál API a nyilvános domainről (`kuperta.hu/api/clients`) | **404** (nginx nem engedi át) ✔ |
| SQL injection | `admin@kuperta.hu' OR '1'='1` a bejelentkezésnél; `x' OR 1=1 --` jelszóként | 400 / 401, nem lép be ✔ |
| SQL injection | `x' OR '1'='1` az ügyfélkeresőben | 0 találat (szövegként keres) ✔ |
| XSS | `<script>alert(1)</script><img src=x onerror=alert(2)>` az érdeklődés űrlapon | Nyers szövegként tárolódik, a portál szövegként jeleníti meg; a CSP inline szkriptet nem enged ✔ |
| CSRF | Munkamenet-süti attribútumai | `HttpOnly; SameSite=Strict` (HTTPS-en `Secure`) ✔ |
| Brute force | 6 hibás jelszó egymás után | 5× 401, 6. kérésre **423** (fiók zárolva 15 percre) ✔ |
| Spam / DoS | 12 űrlapküldés ugyanarról az IP-ről | A korlát után **429** ✔ |
| Bot | Kitöltött rejtett csapdamező (honeypot) | 202 válasz, de nem mentődik ✔ |
| Chat asszisztens | Adatfelvétel a chatben (név, e-mail, üzenet) | Csak kifejezett „Elfogadom és elküldöm” után küld, ugyanazon a védett végponton (validáció, kéréskorlát) ✔ |
| Adatvalidáció | Hozzájárulás nélküli űrlap; 150%-os kedvezmény | 400, magyar hibaüzenettel ✔ |
| Üzleti szabályok | Elküldött ajánlat szerkesztése; ajánlattal rendelkező ügyfél törlése | 409, nem engedi ✔ |
| Számítás | 3 × 25 000 Ft, 10% kedvezmény, 27% ÁFA | nettó 67 500 Ft, bruttó 85 725 Ft (fillérpontos) ✔ |
| Érzékeny adat | Ügyféllista | Adószám maszkolva (`********-2-19`), teljes megtekintés naplózva ✔ |
| Egységtesztek | `npm test` (pénzügyi számítások, titkosítás) | 10/10 sikeres ✔ |

## 2. Függőségek (npm audit)

Az első futtatás 6 sérülékenységet jelzett a szerver függőségeiben (1 kritikus, 4 magas, 1 közepes):

| Csomag | Probléma | Kezelés |
|---|---|---|
| `tar` (a `bcrypt` 5 telepítőjén keresztül) | Útvonal-bejárás csomag kibontásakor (kritikus) | `bcrypt` 6-ra frissítve, amely már nem használja |
| `body-parser`, `qs` | Szolgáltatásmegtagadás (DoS) | `npm audit fix` (javítóverzió) |
| `zod` 3 | Memória-kimerítés túl nagy listák validálásakor | `zod` 4-re frissítve; a 200 kB-os kérésméret-korlát eddig is mérsékelte |

A frissítések után: **0 sérülékenység**, minden teszt és a teljes ügyfélfolyamat újra sikeres.

## 3. Feltárt gyengeségek és javaslatok (prioritás szerint)

Egyik sem kritikus, a rendszer jelen formájában biztonságosan bemutatható.

| # | Gyengeség | Kockázat | Javaslat |
|---|---|---|---|
| 1 | A portál bárhonnan elérhető bejelentkezési oldallal | Közepes | Cloudflare Access (e-mailes egyszeri kód) a `portal.kuperta.hu` elé, kódmódosítás nélkül (lásd TUNNEL.md) |
| 2 | A „fiók zárolva” üzenet elárulja, hogy az e-mail cím létezik | Alacsony | Egységes hibaüzenet zárolt és nem létező fióknál |
| 3 | A JWT kijelentkezés után a lejáratáig (8 óra) érvényes marad | Alacsony | Rövidebb lejárat + visszavonási lista vagy szerveroldali munkamenet |

## 4. Adatvédelmi audit

**Adatleltár**

| Adat | Honnan | Cél | Jogalap | Megőrzés |
|---|---|---|---|---|
| Érdeklődő neve, e-mail, telefon (nem kötelező), cégnév, üzenet, IP-cím | Weboldal űrlap vagy chat asszisztens | Megkeresés megválaszolása, visszaélés-szűrés | Hozzájárulás (GDPR 6. cikk (1) a)) | 6 hónap, ha nem lesz belőle megbízás |
| Ügyfél neve, elérhetősége, adószáma | Portál | Árajánlat, szerződés | Szerződés előkészítése (6. cikk (1) b)) | Számviteli megőrzési idő |
| Munkatárs e-mail, jelszó-hash | Portál | Hozzáférés | Jogos érdek | A munkaviszony végéig |
| Műveleti napló (ki, mikor, mit) | Portál | Elszámoltathatóság | Jogos érdek | Az érintett rekorddal együtt |

**Megfelelés:** adattakarékos űrlap (a telefonszám nem kötelező), kötelező hozzájárulás, adatkezelési
tájékoztató a NAIH elérhetőségével, titkosított átvitel (HTTPS/TLS), az adószám mezőszinten titkosítva
(AES-256-GCM), a hozzáférések naplózva, a kulcsok és jelszavak a verziókövetésen kívül.

**Javaslatok:** a 6 hónapnál régebbi, ügyféllé nem vált érdeklődések automatikus törlése (most kézi);
rendszeres, titkosított helyen tárolt adatbázismentés (a mentés és visszaállítás menete a TUNNEL.md-ben);
a kiszolgáló lemezének titkosítása (BitLocker).
