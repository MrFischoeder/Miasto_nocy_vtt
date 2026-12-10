/* Generator NPC: imiona według pochodzenia i frakcji, wygląd według stylu (ubiór, fryzura, tatuaże, znaki szczególne)
   i wszczepy – najczęściej kosmetyczne, rzadziej użytkowe i bojowe. Wszystko po polsku, opis w formie haseł,
   żeby nie trzeba było odmieniać przez rodzaj. Używa go kreator NPC w app.js (window.NPCGEN). */
(() => {
  'use strict';
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const chance = p => Math.random() < p;
  const some = (a, n) => { const c = [...a], o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]); return o; };
  const wpick = w => { const e = Object.entries(w).filter(([, v]) => v > 0), t = e.reduce((n, [, v]) => n + v, 0); let r = Math.random() * t; for (const [k, v] of e) { if ((r -= v) < 0) return k; } return e[0][0]; };

  /* ---------- imiona ---------- */
  const N = {
    jp: { l: 'japońskie', m: ['Kenji', 'Hiroshi', 'Takeshi', 'Ryo', 'Daichi', 'Kaito', 'Haruto', 'Sora', 'Yuto', 'Ren', 'Shin', 'Akira', 'Kazuo', 'Satoshi', 'Jiro', 'Masato', 'Tetsuo', 'Goro', 'Isamu', 'Noboru', 'Ryuji', 'Shigeru', 'Tadashi', 'Yasuo', 'Makoto', 'Hideo', 'Kenta', 'Taro', 'Ichiro', 'Raiden'],
      f: ['Yuki', 'Aiko', 'Hana', 'Sakura', 'Mei', 'Rin', 'Yui', 'Emi', 'Akemi', 'Kaori', 'Naomi', 'Reiko', 'Sayuri', 'Haruka', 'Misaki', 'Asuka', 'Keiko', 'Noriko', 'Michiko', 'Ayame', 'Kasumi', 'Nanami', 'Shiori', 'Tomoe', 'Yoko', 'Mariko', 'Chiyo', 'Kiyomi', 'Ran', 'Hotaru'],
      s: ['Tanaka', 'Sato', 'Suzuki', 'Takahashi', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Yoshida', 'Yamada', 'Sasaki', 'Matsumoto', 'Inoue', 'Kimura', 'Hayashi', 'Shimizu', 'Mori', 'Ikeda', 'Hashimoto', 'Ishikawa', 'Ogawa', 'Fujita', 'Okada', 'Goto', 'Hasegawa', 'Murakami', 'Kondo', 'Sakamoto', 'Arai', 'Kuroda', 'Takeda', 'Oshiro', 'Kurosawa'] },
    cn: { l: 'chińskie', m: ['Wei', 'Jun', 'Hao', 'Lei', 'Feng', 'Bo', 'Chen', 'Jian', 'Long', 'Ming', 'Qiang', 'Tao', 'Xiang', 'Yong', 'Zhen', 'Kai', 'Liang', 'Shun', 'Gang', 'Peng', 'Bao', 'Rong', 'Hui', 'Cheng', 'Zhi'],
      f: ['Mei', 'Lan', 'Xiu', 'Ying', 'Hua', 'Jing', 'Li', 'Na', 'Fang', 'Yan', 'Lian', 'Qing', 'Xia', 'Hong', 'Ling', 'Ning', 'Ruo', 'Shu', 'Yue', 'Zhen', 'Bai', 'Chun', 'Mingyu', 'Xinyi', 'Jiayi'],
      s: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Huang', 'Zhao', 'Wu', 'Zhou', 'Xu', 'Sun', 'Ma', 'Zhu', 'Hu', 'Guo', 'He', 'Lin', 'Luo', 'Gao', 'Liang', 'Song', 'Tang', 'Feng', 'Deng', 'Han', 'Cao', 'Xie', 'Wong', 'Chan', 'Leung', 'Lau', 'Cheung'] },
    kr: { l: 'koreańskie', m: ['Min-jun', 'Ji-ho', 'Seo-jun', 'Hyun-woo', 'Jae-won', 'Dong-hyun', 'Sung-min', 'Tae-yang', 'Joon', 'Kyung', 'Hoon', 'Woo-jin', 'Sang', 'Jin', 'Yong-su'],
      f: ['Ji-woo', 'Seo-yeon', 'Min-seo', 'Ha-eun', 'Soo-ah', 'Yuna', 'Hye-jin', 'Eun-ji', 'Da-eun', 'Ji-min', 'Bora', 'Na-rae', 'Sun-hee', 'Mi-rae', 'Ye-jin'],
      s: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim', 'Han', 'Oh', 'Seo', 'Shin', 'Kwon', 'Hwang', 'Song', 'Ahn', 'Yoo', 'Hong'] },
    ru: { l: 'rosyjskie', m: ['Dmitrij', 'Siergiej', 'Aleksiej', 'Iwan', 'Nikołaj', 'Władimir', 'Michaił', 'Jurij', 'Wiktor', 'Paweł', 'Oleg', 'Igor', 'Borys', 'Anatolij', 'Konstantin', 'Grigorij', 'Arkadij', 'Leonid', 'Roman', 'Fiodor', 'Gleb', 'Timur', 'Artiom', 'Stanisław', 'Wadim'],
      f: ['Anastazja', 'Natasza', 'Olga', 'Swietłana', 'Tatiana', 'Irina', 'Jelena', 'Katia', 'Ludmiła', 'Maria', 'Nadia', 'Galina', 'Wiera', 'Ksenia', 'Daria', 'Polina', 'Alona', 'Milena', 'Zoja', 'Larisa', 'Sasza', 'Jekaterina', 'Walentina', 'Raisa', 'Uljana'],
      s: ['Iwanow', 'Smirnow', 'Kuzniecow', 'Popow', 'Sokołow', 'Lebiediew', 'Kozłow', 'Nowikow', 'Morozow', 'Pietrow', 'Wołkow', 'Sołowiow', 'Wasiliew', 'Zajcew', 'Pawłow', 'Siemionow', 'Golubiew', 'Winogradow', 'Bogdanow', 'Worobiow', 'Fiodorow', 'Michajłow', 'Bielajew', 'Tarasow', 'Orłow', 'Krylow', 'Gromow', 'Żukow', 'Rybakow', 'Dragunow'], fs: s => s + 'a' },
    ee: { l: 'wschodnioeuropejskie', m: ['Marek', 'Tomasz', 'Krzysztof', 'Piotr', 'Jakub', 'Wojtek', 'Andrij', 'Taras', 'Bohdan', 'Ondřej', 'Jiří', 'Lukáš', 'Dragan', 'Milan', 'Goran', 'Nikola', 'Zoran', 'Vlad', 'Mircea', 'Dorin', 'Arpad', 'Laszlo', 'Darko', 'Bojan', 'Kamil'],
      f: ['Agnieszka', 'Kasia', 'Magda', 'Ola', 'Zuzanna', 'Oksana', 'Olena', 'Iryna', 'Lenka', 'Petra', 'Jana', 'Milica', 'Jelena', 'Dragana', 'Ivana', 'Ioana', 'Andreea', 'Zsofia', 'Eszter', 'Mira', 'Vesna', 'Halyna', 'Daria', 'Bogna', 'Weronika'],
      s: ['Kowalski', 'Nowak', 'Wiśniewski', 'Wójcik', 'Kamiński', 'Lewandowski', 'Zieliński', 'Szymański', 'Kowalenko', 'Szewczenko', 'Bondarenko', 'Tkaczenko', 'Novák', 'Dvořák', 'Svoboda', 'Horvat', 'Petrović', 'Jovanović', 'Nikolić', 'Popescu', 'Ionescu', 'Nagy', 'Kovács', 'Babić', 'Marković'],
      fs: s => s.replace(/ski$/, 'ska').replace(/cki$/, 'cka') },
    us: { l: 'anglojęzyczne', m: ['Jack', 'Mike', 'Danny', 'Ryan', 'Tyler', 'Cody', 'Jake', 'Kyle', 'Logan', 'Mason', 'Hunter', 'Wade', 'Rex', 'Dexter', 'Vince', 'Frank', 'Johnny', 'Sam', 'Nick', 'Gavin', 'Brett', 'Colin', 'Owen', 'Liam', 'Ethan', 'Jesse', 'Clint', 'Duke', 'Rick', 'Spencer'],
      f: ['Jessica', 'Ashley', 'Megan', 'Kelly', 'Sarah', 'Amber', 'Brooke', 'Jenna', 'Riley', 'Morgan', 'Taylor', 'Kayla', 'Holly', 'Sasha', 'Tess', 'Judy', 'Lucy', 'Nora', 'Vicky', 'Kate', 'Molly', 'Paige', 'Jade', 'Raven', 'Stacy', 'Claire', 'Dakota', 'Harper', 'Skye', 'Wren'],
      s: ['Smith', 'Johnson', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Martin', 'Thompson', 'White', 'Harris', 'Clark', 'Lewis', 'Walker', 'Hall', 'Young', 'King', 'Wright', 'Hill', 'Scott', 'Green', 'Baker', 'Adams', 'Nelson', 'Carter', 'Mitchell', 'Parker', 'Collins', 'Stone', 'Reed', 'Hayes', 'Murphy', 'O’Connor', 'McCoy', 'Sullivan', 'Fletcher', 'Hawke', 'Graves'] },
    af: { l: 'afroamerykańskie / afrykańskie', m: ['Marcus', 'Darnell', 'Jamal', 'Tyrone', 'Andre', 'DeShawn', 'Malik', 'Terrell', 'Isaiah', 'Jerome', 'Kwame', 'Kofi', 'Chidi', 'Obi', 'Tunde', 'Jabari', 'Dion', 'Lamar', 'Reggie', 'Desmond'],
      f: ['Keisha', 'Aaliyah', 'Imani', 'Tanisha', 'Jasmine', 'Monique', 'Shanice', 'Nia', 'Zuri', 'Amara', 'Adaeze', 'Ebony', 'Latoya', 'Kendra', 'Simone', 'Nala', 'Ayana', 'Folake', 'Chioma', 'Dominique'],
      s: ['Washington', 'Jackson', 'Jefferson', 'Robinson', 'Freeman', 'Brooks', 'Coleman', 'Banks', 'Okafor', 'Mensah', 'Adeyemi', 'Okonkwo', 'Diallo', 'Abara', 'Boateng', 'Kamara', 'Marshall', 'Bishop', 'Sterling', 'Booker'] },
    es: { l: 'hiszpańskojęzyczne', m: ['José', 'Carlos', 'Miguel', 'Luis', 'Jorge', 'Diego', 'Alejandro', 'Javier', 'Rafael', 'Mateo', 'Santiago', 'Pablo', 'Raúl', 'Héctor', 'Emilio', 'Ramón', 'Esteban', 'Joaquín', 'Rodrigo', 'Andrés', 'Pedro', 'Tomás', 'Iván', 'Julio', 'Marco', 'Chuy', 'Paco', 'Nacho', 'Beto', 'Lalo'],
      f: ['María', 'Lucía', 'Sofía', 'Valentina', 'Camila', 'Isabela', 'Gabriela', 'Daniela', 'Carmen', 'Rosa', 'Ana', 'Elena', 'Paloma', 'Pilar', 'Inés', 'Luz', 'Marisol', 'Ximena', 'Catalina', 'Mariana', 'Guadalupe', 'Dolores', 'Esperanza', 'Paz', 'Yesenia', 'Lupe', 'Itzel', 'Renata', 'Alma', 'Frida'],
      s: ['García', 'Rodríguez', 'Martínez', 'Hernández', 'López', 'González', 'Pérez', 'Sánchez', 'Ramírez', 'Torres', 'Flores', 'Rivera', 'Gómez', 'Díaz', 'Reyes', 'Morales', 'Cruz', 'Ortiz', 'Gutiérrez', 'Chávez', 'Ramos', 'Vargas', 'Castillo', 'Jiménez', 'Romero', 'Herrera', 'Medina', 'Aguilar', 'Vega', 'Mendoza', 'Salazar', 'Navarro', 'Delgado', 'Fuentes', 'Escobar', 'Montoya'] },
    fr: { l: 'francuskie', m: ['Jean', 'Pierre', 'Luc', 'Antoine', 'Hugo', 'Julien', 'Mathis', 'Lucas', 'Théo', 'Baptiste', 'Rémy', 'Gaston', 'Olivier', 'Étienne', 'Mathieu', 'Gilles', 'Lionel', 'Yves', 'René', 'Jacques'],
      f: ['Camille', 'Chloé', 'Léa', 'Manon', 'Inès', 'Juliette', 'Margaux', 'Élodie', 'Amélie', 'Céline', 'Nathalie', 'Sylvie', 'Claire', 'Mathilde', 'Océane', 'Yvette', 'Odile', 'Margot', 'Solène', 'Noémie'],
      s: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garnier', 'Rousseau', 'Fontaine', 'Chevalier', 'Mercier', 'Blanchard', 'Lambert', 'Girard', 'Dupont', 'Baptiste', 'Toussaint'] },
    de: { l: 'niemieckie', m: ['Lukas', 'Jonas', 'Felix', 'Maximilian', 'Paul', 'Niklas', 'Tobias', 'Stefan', 'Klaus', 'Jürgen', 'Dieter', 'Uwe', 'Horst', 'Matthias', 'Florian', 'Sven', 'Dirk', 'Rolf', 'Karl', 'Otto'],
      f: ['Anna', 'Lena', 'Leonie', 'Hannah', 'Sophie', 'Lara', 'Katrin', 'Sabine', 'Ute', 'Heike', 'Petra', 'Greta', 'Frieda', 'Ilse', 'Marlene', 'Klara', 'Annika', 'Birgit', 'Anke', 'Jana'],
      s: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Braun', 'Krüger', 'Hartmann', 'Lange', 'Vogel', 'Krause', 'Brandt', 'Haas', 'Engel'] },
    it: { l: 'włoskie', m: ['Marco', 'Luca', 'Giovanni', 'Alessandro', 'Matteo', 'Lorenzo', 'Andrea', 'Francesco', 'Salvatore', 'Vincenzo', 'Giuseppe', 'Antonio', 'Paolo', 'Enzo', 'Dario', 'Carlo', 'Fabio', 'Massimo', 'Nico', 'Tony'],
      f: ['Giulia', 'Chiara', 'Francesca', 'Sara', 'Martina', 'Alessia', 'Elisa', 'Valentina', 'Federica', 'Silvia', 'Paola', 'Lucia', 'Rosa', 'Bianca', 'Gina', 'Teresa', 'Carla', 'Serena', 'Livia', 'Donatella'],
      s: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Caruso', 'Santoro', 'Leone'] },
    ar: { l: 'arabskie / bliskowschodnie', m: ['Omar', 'Ali', 'Hassan', 'Karim', 'Youssef', 'Tariq', 'Rami', 'Samir', 'Nabil', 'Faris', 'Khalid', 'Amir', 'Ziad', 'Malik', 'Hamza', 'Darius', 'Reza', 'Kamal', 'Bilal', 'Idris'],
      f: ['Layla', 'Fatima', 'Amira', 'Yasmin', 'Nour', 'Salma', 'Leila', 'Rania', 'Dalia', 'Hana', 'Samira', 'Zainab', 'Mariam', 'Farah', 'Lina', 'Shirin', 'Noor', 'Aisha', 'Dina', 'Soraya'],
      s: ['Haddad', 'Nasser', 'Khalil', 'Saleh', 'Hamdan', 'Mansour', 'Aziz', 'Rahman', 'Farouk', 'Karimi', 'Hosseini', 'Tehrani', 'Barakat', 'Darwish', 'Jaber', 'Najjar', 'Sabbagh', 'Shami', 'Yassin', 'Zaidi'] },
    in: { l: 'hinduskie', m: ['Arjun', 'Rahul', 'Vikram', 'Ravi', 'Amit', 'Sanjay', 'Raj', 'Dev', 'Kiran', 'Rohan', 'Aditya', 'Nikhil', 'Varun', 'Sunil', 'Ishaan'],
      f: ['Priya', 'Anjali', 'Neha', 'Kavya', 'Divya', 'Pooja', 'Meera', 'Asha', 'Riya', 'Sita', 'Lakshmi', 'Nisha', 'Tara', 'Indira', 'Shreya'],
      s: ['Patel', 'Sharma', 'Singh', 'Kumar', 'Gupta', 'Mehta', 'Reddy', 'Iyer', 'Nair', 'Rao', 'Chopra', 'Kapoor', 'Malhotra', 'Bose', 'Das'] }
  };
  const ORIGINS = Object.fromEntries(Object.entries(N).map(([k, v]) => [k, v.l]));

  // ksywy: uliczne, po polsku i po angielsku (w Mieście Nocy mówi się mieszanką)
  const NICK = ['Igła', 'Szczur', 'Neon', 'Bit', 'Kostka', 'Złom', 'Czarna', 'Lis', 'Duch', 'Wolt', 'Smok', 'Kruk', 'Mgła', 'Szkło', 'Chrom', 'Iskra', 'Zero', 'Rdza', 'Kobra', 'Piksel', 'Tygrys', 'Śruba', 'Sowa', 'Diesel', 'Bzyk', 'Grzmot', 'Kafel', 'Żyleta', 'Ćma', 'Bestia', 'Szpila', 'Kieł', 'Mrówa', 'Hiena', 'Kret', 'Tasak', 'Wiedźma', 'Pająk', 'Biały', 'Kaczor', 'Prąd', 'Szron',
    'Razor', 'Glitch', 'Spike', 'Ghost', 'Static', 'Blade', 'Vector', 'Hex', 'Rook', 'Viper', 'Jinx', 'Tank', 'Patch', 'Shiv', 'Wire', 'Echo', 'Nova', 'Fuse', 'Byte', 'Dice', 'Torch', 'Rust', 'Crash', 'Smoke', 'Bones', 'Halo', 'Mantis', 'Saint', 'Sparks', 'Lucky', 'Ace', 'Cipher', 'Neko', 'Blaze', 'Cherry', 'Dutch', 'Gator', 'Psycho', 'Skull', 'Tiny', 'Voodoo'];
  const NICK_O = { jp: ['Oni', 'Kitsune', 'Ryu', 'Kage', 'Tora', 'Hebi', 'Kumo', 'Yurei'], cn: ['Smok', 'Tygrys', 'Lotos', 'Jadeit', 'Feniks', 'Long', 'Bai Hu'], ru: ['Miedwied', 'Wołk', 'Kozak', 'Car', 'Zima', 'Babuszka', 'Gruby'], es: ['Loco', 'Chato', 'Flaco', 'Gordo', 'Güero', 'Lobo', 'Santo', 'Diablo', 'Chispa', 'Cuervo', 'Muñeca', 'Reina'], fr: ['Le Rat', 'Bijou', 'Loup'], it: ['Il Toro', 'Lupo', 'Volpe'] };

  /* ---------- frakcje: skąd biorą się imiona, jak się ubierają, jaki archetyp, ile chromu ---------- */
  const FACTIONS = {
    yakuza: { l: 'Yakuza', o: { jp: 90 }, st: ['yakuza'], arch: ['Gangster uliczny', 'Najemnik', 'Ochroniarz korporacji'], cy: 'typ' },
    triada: { l: 'Triada', o: { cn: 85, kr: 5 }, st: ['triada'], arch: ['Gangster uliczny', 'Najemnik'], cy: 'typ' },
    bractwo: { l: 'Bractwo (mafia rosyjska)', o: { ru: 70, ee: 30 }, st: ['bractwo'], arch: ['Gangster uliczny', 'Najemnik', 'Ochroniarz korporacji'], cy: 'typ' },
    kartel: { l: 'Kartel / gang latynoski', o: { es: 90 }, st: ['latino', 'gang'], arch: ['Gangster uliczny', 'Najemnik'], cy: 'auto' },
    haiti: { l: 'Gang z Karaibów (voodoo, netrunnerzy)', o: { fr: 50, af: 50 }, st: ['voodoo'], arch: ['Netrunner', 'Gangster uliczny'], cy: 'typ' },
    psycho: { l: 'Gang chromowanych psycholi', o: { mix: 100 }, st: ['chrom'], arch: ['Cyberpsychol', 'Gangster uliczny'], cy: 'ciezki' },
    punki: { l: 'Gang uliczny (punki, mieszany)', o: { mix: 100 }, st: ['punk', 'gang'], arch: ['Gangster uliczny'], cy: 'auto' },
    nomadzi: { l: 'Nomadzi', o: { us: 45, es: 25, af: 15, ee: 15 }, st: ['nomada'], arch: ['Nomada / kierowca', 'Technik'], cy: 'auto' },
    korpoJp: { l: 'Korporacja japońska', o: { jp: 70, mix: 30 }, st: ['korpo', 'ochrona'], arch: ['Korporacyjny menedżer', 'Ochroniarz korporacji'], cy: 'typ' },
    korpoCn: { l: 'Korporacja chińska', o: { cn: 70, mix: 30 }, st: ['korpo', 'ochrona'], arch: ['Korporacyjny menedżer', 'Ochroniarz korporacji'], cy: 'typ' },
    korpoUs: { l: 'Korporacja amerykańska (zbrojeniówka)', o: { us: 60, af: 20, mix: 20 }, st: ['korpo', 'ochrona'], arch: ['Korporacyjny menedżer', 'Oddział szturmowy', 'Ochroniarz korporacji'], cy: 'typ' },
    korpoEu: { l: 'Korporacja europejska', o: { de: 30, fr: 25, it: 20, ee: 25 }, st: ['korpo'], arch: ['Korporacyjny menedżer', 'Ochroniarz korporacji'], cy: 'auto' },
    policja: { l: 'Policja miejska', o: { mix: 100 }, st: ['glina'], arch: ['Glina patrolowy', 'Oddział szturmowy'], cy: 'auto' },
    netrun: { l: 'Kolektyw netrunnerów', o: { mix: 100 }, st: ['net'], arch: ['Netrunner'], cy: 'typ' },
    media: { l: 'Media, scena, show-biznes', o: { mix: 100 }, st: ['rocker', 'elita'], arch: ['Gwiazda sceny'], cy: 'kosm' },
    cywile: { l: 'Zwykli mieszkańcy', o: { mix: 100 }, st: ['cywil', 'tech', 'menel'], arch: ['Cywil', 'Technik'], cy: 'auto' }
  };

  /* ---------- styl: ubiór i fryzury typowe dla roli ---------- */
  const STYLES = {
    punk: { l: 'Punk uliczny', arch: 'Gangster uliczny',
      top: ['podarta skórzana kurtka nabijana ćwiekami', 'kamizelka z naszywkami zespołów', 'siatkowa koszulka pod ramoneską', 'kurtka z odblaskowego winylu', 'bluza z kapturem z wyciętymi rękawami', 'top z łańcuchem zamiast ramiączek', 'przeżarty T-shirt z logo nieistniejącego zespołu'],
      bot: ['podarte rurki w kratę', 'skórzane spodnie z łatami', 'bojówki pomazane farbą w sprayu', 'kabaretki pod szortami z dżinsu', 'spodnie z zamkami na całej długości'],
      shoe: ['ciężkie glany z metalowymi noskami', 'buty na platformie ze świecącymi podeszwami', 'zdarte trampki z taśmą klejącą', 'motocyklowe buty z klamrami'],
      acc: ['obroża z kolcami', 'łańcuch przy pasku', 'agrafki w uszach', 'gogle na czole', 'naszywka z przekreślonym logo korporacji', 'kolczyk w nosie z diodą', 'rękawiczki bez palców'],
      hair: ['irokez na sztorc', 'wygolona połowa głowy, druga połowa do ramion', 'kolce usztywnione żelem', 'dredy związane drutem', 'krzywo ścięta grzywka', 'łysa czaszka z tatuażem'],
      manner: ['prowokuje dla zabawy', 'pluje pod nogi rozmówcy', 'gada szybko i głośno', 'nikomu nie ufa', 'szuka zaczepki', 'śmieje się w nieodpowiednich momentach'] },
    gang: { l: 'Gangster', arch: 'Gangster uliczny',
      top: ['bluza w barwach gangu', 'skórzana kurtka z wyszytym symbolem gangu', 'kamizelka kuloodporna na gołą klatę', 'koszula rozpięta do połowy', 'kurtka bomberka z naszywkami'],
      bot: ['workowate dżinsy', 'dresowe spodnie z lampasami', 'bojówki', 'czarne dżinsy z łańcuchem'],
      shoe: ['białe sneakersy, zawsze czyste', 'wojskowe buty', 'sportowe buty z podświetleniem', 'kowbojki ze stalowym okuciem'],
      acc: ['złoty łańcuch', 'chusta w barwach gangu', 'sygnet z czaszką', 'okulary przeciwsłoneczne nawet w nocy', 'zegarek z holograficzną tarczą', 'nóż sprężynowy za paskiem'],
      hair: ['krótko ścięte boki, żel na górze', 'warkoczyki przy skórze', 'wygolone wzory na skroniach', 'kucyk', 'ogolona głowa'],
      manner: ['patrzy spode łba', 'mówi „my”, nigdy „ja”', 'liczy pieniądze przy wszystkich', 'lojalny do bólu wobec swoich', 'chełpi się swoimi akcjami'] },
    yakuza: { l: 'Yakuza', arch: 'Najemnik',
      top: ['czarny garnitur szyty na miarę', 'garnitur w prążki z jedwabną koszulą', 'biała koszula z podwiniętymi rękawami odsłaniającymi irezumi', 'skórzany płaszcz do kostek', 'kurtka sukajan z haftowanym tygrysem'],
      bot: ['spodnie od garnituru z kantem', 'czarne spodnie z jedwabiu'],
      shoe: ['wypolerowane czarne oksfordy', 'lakierki', 'skórzane mokasyny'],
      acc: ['ciemne okulary', 'cienki krawat', 'złota przypinka z herbem klanu', 'brak małego palca u lewej dłoni', 'parasol z ukrytym ostrzem', 'papierosy w metalowej papierośnicy'],
      hair: ['zaczesane do tyłu na żel', 'punch perm (krótka trwała)', 'krótka, wojskowa fryzura', 'długie włosy związane w kok'],
      manner: ['nienagannie uprzejmy, aż strach', 'kłania się lekko przy powitaniu', 'nie podnosi głosu', 'honor stawia ponad zysk', 'obserwuje dłonie rozmówcy'] },
    triada: { l: 'Triada', arch: 'Gangster uliczny',
      top: ['jedwabna koszula ze stójką', 'czarna marynarka bez kołnierza', 'kurtka z haftowanym smokiem', 'obcisły golf pod płaszczem', 'tradycyjna kurtka tang z neonowym obszyciem'],
      bot: ['proste czarne spodnie', 'spodnie od garnituru'],
      shoe: ['skórzane półbuty', 'miękkie buty do kung-fu', 'czarne sneakersy'],
      acc: ['jadeitowa bransoleta', 'złoty ząb', 'wachlarz z ostrymi krawędziami', 'amulet z czerwonym sznurkiem', 'drogi zegarek'],
      hair: ['krótka grzywka zaczesana na bok', 'długi warkocz', 'ogolona głowa z wytatuowanym smokiem', 'równo przycięte do brody'],
      manner: ['uśmiecha się, gdy grozi', 'mówi przysłowiami', 'zawsze negocjuje cenę', 'szanuje starszych rangą', 'pije herbatę w każdej sytuacji'] },
    bractwo: { l: 'Bractwo (rosyjska mafia)', arch: 'Gangster uliczny',
      top: ['skórzana kurtka z kożuchem', 'dres w trzy paski i złoty łańcuch', 'czarny golf pod skórą', 'płaszcz z wielbłądziej wełny', 'koszula rozpięta, krzyż na piersi'],
      bot: ['dresowe spodnie', 'czarne dżinsy', 'spodnie od garnituru'],
      shoe: ['ciężkie zimowe buty', 'lakierki', 'klapki na skarpety, nawet na mieście'],
      acc: ['wytatuowane gwiazdy na ramionach', 'sygnety na każdym palcu', 'futrzana czapka', 'piersiówka', 'różaniec owinięty wokół nadgarstka'],
      hair: ['krótko przy skórze', 'łysa głowa', 'zaczesane do tyłu z siwizną na skroniach', 'blond kucyk'],
      manner: ['pije i nie upija się', 'mówi mało, groźnie i konkretnie', 'wierny bratu do śmierci', 'sentymentalny przy muzyce', 'pogardza korporacjami'] },
    latino: { l: 'Gang latynoski', arch: 'Gangster uliczny',
      top: ['jedwabna koszula we wzory, rozpięta', 'biała podkoszulka z wyhaftowaną Matką Boską', 'kamizelka z frędzlami', 'kurtka z wyszytym napisem „La Familia”', 'krótki top i bomberka w barwach gangu'],
      bot: ['wyprasowane spodnie khaki', 'czarne spodnie z kantem', 'dżinsy z wysokim stanem'],
      shoe: ['kowbojki z wężowej skóry', 'czyste skórzane półbuty', 'sneakersy w barwach gangu'],
      acc: ['złoty krzyżyk', 'chusta bandana', 'różaniec', 'sygnet z inicjałami', 'medalik ze świętym', 'kluczyki do wypieszczonego lowridera'],
      hair: ['wysoko podgolone boki i zaczesana góra', 'długie czarne włosy z grzywką', 'krótkie loki', 'kucyk z tyłu głowy', 'starannie przystrzyżony wąs'],
      manner: ['rodzina przede wszystkim', 'mówi płynną mieszanką hiszpańskiego i angielskiego', 'dumny z dzielnicy', 'religijny na swój sposób', 'nie odpuszcza zniewagi'] },
    voodoo: { l: 'Gang z Karaibów', arch: 'Netrunner',
      top: ['luźna lniana koszula', 'kamizelka obszyta koralikami', 'kolorowa chusta na ramionach', 'płaszcz z naszytymi amuletami'],
      bot: ['lniane spodnie', 'długa wzorzysta spódnica', 'bojówki'],
      shoe: ['sandały', 'boso', 'zdarte buty robocze'],
      acc: ['naszyjnik z kości i kabli', 'woreczek z ziołami', 'pierścienie z wpiętymi chipami', 'czaszka wymalowana na twarzy', 'świeca w kieszeni'],
      hair: ['długie dredy z koralikami', 'chusta zawiązana na głowie', 'krótkie afro', 'warkoczyki do pasa'],
      manner: ['mówi o „duchach w sieci”', 'nie ufa obcym', 'śpiewa pod nosem po kreolsku', 'wierzy w znaki'] },
    chrom: { l: 'Chromowany psychol', arch: 'Cyberpsychol',
      top: ['kamizelka ze stalowych płyt przykręconych do ciała', 'brak koszuli – tors to chrom', 'skórzana uprząż z kablami', 'płaszcz z blachy i gumy'],
      bot: ['skórzane spodnie z kablami w szwach', 'bojówki pocięte nożem', 'metalowe nagolenniki'],
      shoe: ['wojskowe buty wzmacniane stalą', 'cybernogi bez obuwia'],
      acc: ['czaszka wroga przy pasie', 'diody wkręcone w skórę', 'łańcuchy', 'maska z czerwonymi optykami'],
      hair: ['brak włosów – metalowa czaszka', 'kilka kabli zamiast włosów', 'spalona, krótka szczecina'],
      manner: ['śmieje się w trakcie walki', 'mówi do swoich wszczepów', 'ma ataki agresji', 'traci wątek w rozmowie', 'czuje się bogiem'] },
    korpo: { l: 'Korpo', arch: 'Korporacyjny menedżer',
      top: ['grafitowy garnitur z inteligentnej tkaniny', 'kostium z ostrymi ramionami', 'płaszcz z logo korporacji na podszewce', 'nieskazitelnie biała koszula i wąski krawat', 'marynarka z wbudowanym holo-identyfikatorem'],
      bot: ['spodnie od garnituru', 'ołówkowa spódnica', 'wąskie spodnie z kantem'],
      shoe: ['lakierki', 'szpilki z metalowymi obcasami', 'eleganckie oksfordy', 'skórzane botki'],
      acc: ['identyfikator z czipem na smyczy', 'drogi zegarek', 'teczka z zamkiem biometrycznym', 'spinki do mankietów z logo firmy', 'smartokulary', 'perfumy, które czuć z daleka'],
      hair: ['krótko, idealnie przycięte', 'gładki bob', 'zaczesane do tyłu', 'ciasny kok', 'fryzura „na prezesa” z pasemkami siwizny'],
      manner: ['zawsze się spieszy', 'mówi korpomową', 'patrzy na wszystkich z góry', 'sprawdza wiadomości w środku rozmowy', 'uprzejmy tylko do momentu podpisania umowy'] },
    ochrona: { l: 'Ochrona / żołnierz korporacji', arch: 'Ochroniarz korporacji',
      top: ['taktyczna kurtka w barwach firmy', 'kamizelka kuloodporna z logo', 'czarny garnitur ochroniarza z kevlarową podszewką', 'mundur polowy w miejskim kamuflażu'],
      bot: ['taktyczne spodnie', 'spodnie od munduru'],
      shoe: ['wojskowe buty', 'ciężkie buty taktyczne'],
      acc: ['słuchawka w uchu', 'kabura na udzie', 'hełm z wizjerem', 'krótkofalówka', 'pałka elektryczna'],
      hair: ['krótka wojskowa', 'ogolona na zero', 'kucyk ściśle związany'],
      manner: ['odpowiada regulaminem', 'nie zdejmuje okularów', 'czujny, rozgląda się po wyjściach', 'zmęczony, ale profesjonalny'] },
    solo: { l: 'Najemnik', arch: 'Najemnik',
      top: ['pancerna kurtka pełna zadrapań', 'płaszcz z podszewką z kevlaru', 'taktyczny golf', 'wojskowa kurtka bez naszywek'],
      bot: ['bojówki z kieszeniami na magazynki', 'czarne spodnie taktyczne'],
      shoe: ['zdarte wojskowe buty', 'lekkie buty biegowe'],
      acc: ['kabura pod pachą', 'nieśmiertelniki', 'rękawice taktyczne', 'zegarek wojskowy', 'cygaro'],
      hair: ['krótko, praktycznie', 'ogolona głowa', 'długie, związane, żeby nie przeszkadzały', 'siwiejąca szczecina'],
      manner: ['rozmawia tylko o pieniądzach', 'zawsze siada plecami do ściany', 'spokojny jak głaz', 'czarny humor', 'nie zostawia świadków'] },
    net: { l: 'Netrunner', arch: 'Netrunner',
      top: ['przyciasny kombinezon chłodzący', 'bluza z kapturem z kablami w rękawach', 'za duży sweter', 'kurtka z ekranem LED na plecach'],
      bot: ['legginsy z siatką chłodzącą', 'luźne dresy', 'bojówki'],
      shoe: ['skarpetki i klapki', 'lekkie trampki', 'kapcie – rzadko wychodzi z domu'],
      acc: ['wizjer na pół twarzy', 'kable wpięte w kark', 'napój energetyczny w ręce', 'okulary z ekranem', 'opaska z diodami na czole'],
      hair: ['niebieska grzywka zakrywająca jedno oko', 'ogolona głowa z gniazdami', 'tłuste, dawno nie myte', 'krótki bob w kolorze kwasowej zieleni'],
      manner: ['mówi w żargonie', 'nie patrzy w oczy', 'blady, jakby nie widział słońca', 'tryska sarkazmem', 'ciągle stuka palcami'] },
    nomada: { l: 'Nomada', arch: 'Nomada / kierowca',
      top: ['spłowiała kurtka dżinsowa', 'skórzana kurtka z frędzlami', 'koszula w kratę', 'pustynny płaszcz z kapturem', 'kamizelka z naszywką klanu'],
      bot: ['wytarte dżinsy', 'skórzane spodnie motocyklowe', 'bojówki w pustynnym kolorze'],
      shoe: ['kowbojki', 'buty motocyklowe', 'buty trekkingowe'],
      acc: ['chusta przeciwpyłowa', 'gogle', 'klucz francuski za paskiem', 'kapelusz', 'rodzinny medalion'],
      hair: ['długie, rozwiane wiatrem', 'warkocz', 'krótka broda', 'przyprószone pyłem'],
      manner: ['rodzina i klan ponad wszystko', 'nieufny wobec miastowych', 'zna się na silnikach', 'opowiada historie z pustkowi'] },
    glina: { l: 'Glina', arch: 'Glina patrolowy',
      top: ['mundur policyjny z kamizelką', 'płaszcz detektywa i odznaka na pasku', 'kurtka z napisem POLICJA', 'koszula z poluzowanym krawatem'],
      bot: ['spodnie od munduru', 'zwykłe dżinsy'],
      shoe: ['służbowe buty', 'zdarte półbuty'],
      acc: ['odznaka', 'kajdanki', 'kubek kawy', 'kamera na piersi', 'pałka', 'okulary lustrzanki'],
      hair: ['krótka służbowa', 'przerzedzone, zaczesane', 'ciasny kucyk'],
      manner: ['zmęczony służbą', 'przyjmuje „prezenty”', 'trzyma się procedur', 'cyniczny', 'zna każdego dilera w okolicy'] },
    rocker: { l: 'Rocker / artysta', arch: 'Gwiazda sceny',
      top: ['skórzana kurtka z wymalowanym logo zespołu', 'kamizelka bez koszuli', 'błyszczący, holograficzny płaszcz', 'podarty T-shirt z własnym logo'],
      bot: ['skórzane spodnie', 'obcisłe czarne dżinsy', 'spódnica z łańcuchami'],
      shoe: ['kowbojki', 'buty na koturnie', 'glany'],
      acc: ['gitara na plecach', 'srebrne pierścienie', 'okulary w kształcie serc', 'neonowy makijaż', 'kostka gitarowa na szyi'],
      hair: ['długie, rozczochrane', 'farbowane na platynowy blond', 'irokez w kolorach tęczy', 'grzywka do oczu'],
      manner: ['pozuje, jakby wszędzie były kamery', 'buntuje się dla zasady', 'charyzmatyczny', 'flirtuje ze wszystkimi', 'pije za dużo'] },
    tech: { l: 'Technik / mechanik', arch: 'Technik',
      top: ['kombinezon roboczy z plamami smaru', 'kamizelka z mnóstwem kieszeni', 'flanelowa koszula z podwiniętymi rękawami'],
      bot: ['robocze spodnie', 'ogrodniczki'],
      shoe: ['buty robocze ze stalowymi noskami', 'zdarte trampki'],
      acc: ['lupa na opasce', 'pas z narzędziami', 'lutownica w kieszeni', 'gogle spawalnicze', 'zapach smaru i kalafonii'],
      hair: ['krótkie, przypalone na końcówkach', 'chusta na głowie', 'związane gumką od kabla'],
      manner: ['mówi do maszyn', 'zirytowany głupimi pytaniami', 'zawsze coś majstruje', 'targuje się o części'] },
    medyk: { l: 'Uliczny lekarz', arch: 'Uliczny lekarz',
      top: ['poplamiony fartuch na kurtce', 'sweter z łatami na łokciach', 'chirurgiczna bluza'],
      bot: ['zwykłe spodnie', 'spodnie chirurgiczne'],
      shoe: ['wygodne buty', 'gumowe klapki'],
      acc: ['rękawiczki lateksowe', 'stetoskop', 'torba z lekami', 'okulary w drucianej oprawce', 'zapach środka dezynfekującego'],
      hair: ['siwe, zaniedbane', 'krótkie i praktyczne', 'czepek chirurgiczny'],
      manner: ['nie zadaje pytań', 'gotówka z góry', 'drżą mu ręce, dopóki nie zacznie operować', 'cynicznie żartuje o śmierci'] },
    fixer: { l: 'Fixer / pośrednik', arch: 'Fixer / pośrednik',
      top: ['drogi garnitur bez krawata', 'kurtka ze skóry jaszczurki', 'jedwabna koszula', 'płaszcz z wieloma ukrytymi kieszeniami'],
      bot: ['eleganckie spodnie', 'czarne dżinsy'],
      shoe: ['włoskie mokasyny', 'skórzane botki'],
      acc: ['kilka telefonów naraz', 'złote pierścienie', 'cygaro', 'okulary w złotych oprawkach', 'notes, który zawsze nosi przy sobie'],
      hair: ['zaczesane do tyłu', 'starannie przycięta broda', 'krótkie, siwe', 'elegancki kok'],
      manner: ['zna wszystkich', 'nigdy nie mówi wprost', 'zawsze ma „robotę na już”', 'liczy przysługi', 'uśmiech handlarza'] },
    elita: { l: 'Elita / bogacz', arch: 'Korporacyjny menedżer',
      top: ['suknia z materiału zmieniającego kolor', 'garnitur od projektanta', 'futro z syntetycznego tygrysa', 'marynarka z wplecionymi diodami'],
      bot: ['spodnie z połyskującego materiału', 'długa spódnica z rozcięciem'],
      shoe: ['buty z prawdziwej skóry', 'szpilki z kryształami'],
      acc: ['biżuteria z platyny', 'pies-robot na smyczy', 'osobisty ochroniarz', 'holograficzny tatuaż na policzku', 'bilet na prywatny przelot'],
      hair: ['fryzura z salonu, idealna', 'włosy w kolorze płynnego złota', 'peruka na każdą okazję'],
      manner: ['nie zna cen', 'traktuje ludzi jak meble', 'nudzi się wszystkim', 'znudzony, szuka mocnych wrażeń'] },
    cywil: { l: 'Zwykły mieszkaniec', arch: 'Cywil',
      top: ['tania kurtka przeciwdeszczowa', 'firmowa koszulka z baru, w którym pracuje', 'bluza z kapturem', 'sweter z drugiej ręki', 'kurtka puchowa'],
      bot: ['dżinsy', 'dresy', 'spodnie robocze'],
      shoe: ['zniszczone sneakersy', 'tanie buty z marketu', 'kalosze'],
      acc: ['torba na zakupy', 'stary telefon z pękniętym ekranem', 'maseczka przeciwsmogowa', 'parasol', 'słuchawki'],
      hair: ['zwykła, krótka fryzura', 'kucyk', 'odrosty po farbowaniu', 'czapka zamiast fryzury'],
      manner: ['nie chce kłopotów', 'zmęczony po zmianie', 'plotkuje o sąsiadach', 'boi się gangów', 'marzy o wyjeździe z miasta'] },
    menel: { l: 'Bezdomny / ćpun', arch: 'Cywil',
      top: ['kilka warstw brudnych swetrów', 'płaszcz z folii', 'podarta kurtka wojskowa'],
      bot: ['za duże spodnie przewiązane sznurkiem', 'podarte dresy'],
      shoe: ['buty bez sznurówek', 'owinięte szmatami stopy', 'różne buty na każdej nodze'],
      acc: ['wózek z dobytkiem', 'inhalator z czymś nielegalnym', 'kartonowa tabliczka', 'pies na sznurku'],
      hair: ['skołtunione', 'łysiejące', 'długie i siwe'],
      manner: ['mamrocze do siebie', 'wie, co się dzieje na ulicy', 'sprzeda informację za dawkę', 'paranoiczny'] }
  };

  /* ---------- wygląd ogólny ---------- */
  const AGE = [['młodziak, ok. %d lat', 16, 20], ['ok. %d lat', 21, 29], ['ok. %d lat', 30, 39], ['ok. %d lat', 40, 54], ['po pięćdziesiątce (%d)', 55, 70]];
  const BUILD = ['drobna budowa', 'żylasta, chuda sylwetka', 'atletyczna sylwetka', 'krępa, mocna budowa', 'potężna, szeroka w barach sylwetka', 'przeciętna budowa', 'wysoki wzrost i długie kończyny', 'niski wzrost, ale twarda postura', 'nadwaga i ciężki krok', 'sylwetka tancerza'];
  const HAIRC = ['czarne', 'kruczoczarne z granatowym połyskiem', 'ciemnobrązowe', 'rude', 'platynowy blond', 'siwe', 'farbowane na neonowy róż', 'farbowane na elektryczny błękit', 'zielone jak kwas', 'fioletowe', 'srebrne', 'dwukolorowe (czerń i czerwień)', 'z neonowymi końcówkami', 'brązowe z pasemkami', 'białe jak mleko'];
  const HAIRG = ['krótko przycięte', 'długie do pasa', 'asymetryczny bob', 'loki do ramion', 'zaczesane na bok', 'kok z wbitymi pałeczkami', 'warkocze', 'kręcone afro', 'undercut', 'kucyk', 'postrzępione, jakby ciął je nożem'];
  const EYES = ['ciemne oczy', 'zielone oczy', 'szare, zimne oczy', 'niebieskie oczy', 'bursztynowe oczy', 'zmęczone oczy z workami', 'oczy różnego koloru', 'czujne, wąskie oczy'];
  const MARKS = ['blizna przez brew', 'blizna po oparzeniu na szyi', 'złamany nos', 'brak kawałka ucha', 'pieg nad wargą', 'szrama na policzku', 'złoty ząb', 'krzywy uśmiech', 'drżąca dłoń', 'utyka na jedną nogę', 'pachnie tanim tytoniem', 'zawsze żuje gumę', 'ciągle pociąga nosem', 'ma charakterystyczny chrapliwy głos', 'mówi z silnym akcentem', 'piękny, melodyjny głos', 'paznokcie obgryzione do krwi', 'pieprzyki na całej twarzy'];
  const TATM = ['smok', 'koi', 'czaszka z obwodem drukowanym', 'kod kreskowy', 'róża z kolcami z drutu', 'tygrys', 'wąż', 'skrzydła', 'logo dawnego zespołu', 'imię byłej miłości', 'kanji „honor”', 'gwiazdy', 'pajęczyna', 'oko w trójkącie', 'kod QR prowadzący do memu', 'Matka Boska', 'liczby – data śmierci brata', 'symbol gangu', 'płomienie', 'geometryczne wzory'];
  const TATP = ['na szyi', 'na przedramieniu', 'na dłoni', 'pod okiem', 'na karku', 'na całych plecach', 'na łydce', 'na skroni', 'na palcach', 'na obojczyku'];
  const QUIRK = ['zbiera kapsle od rzadkich napojów', 'zawsze nosi przy sobie talię kart', 'boi się psów', 'ma chorą matkę na utrzymaniu', 'nienawidzi korporacji, które zabrały mu dom', 'jest winien pieniądze niewłaściwym ludziom', 'kiedyś był sportowcem', 'ma rodzeństwo w innym gangu', 'kolekcjonuje stare płyty winylowe', 'wierzy, że sieć ma duszę', 'marzy o własnym barze', 'jest informatorem policji', 'nosi zdjęcie dziecka w portfelu', 'nie znosi deszczu', 'zawsze płaci gotówką', 'ma alergię na syntetyczne mięso', 'udaje, że nie zna angielskiego', 'trzyma kota w ciasnym mieszkaniu'];

  /* ---------- wszczepy ---------- */
  const CY_KOSM = ['podskórne tatuaże świecące w ciemności', 'chromowane paznokcie', 'tęczówki zmieniające kolor', 'diody LED pod skórą przedramion', 'światłowodowe włosy mieniące się kolorami', 'chromowana płytka na skroni', 'holograficzny makijaż', 'metalowe linie wtopione w policzki', 'zęby z chromu', 'kolczyki wszczepione bezpośrednio w kość', 'skóra z połyskiem jak lakier', 'elektroniczny tatuaż pokazujący godzinę', 'świecące źrenice', 'chromowane opuszki palców', 'podskórny wzór z mikroobwodów na szyi', 'syntetyczna skóra w nienaturalnym kolorze', 'ozdobne gniazdo na karku z grawerem', 'cyberuszy w kształcie kocich', 'tatuaż animowany – rusza się', 'metaliczne usta', 'ozdobne śruby w czole', 'lustrzane soczewki zamiast białek oczu', 'neonowe żyłki pod skórą dłoni', 'wszczepiony zegar w nadgarstku', 'brwi z diod', 'skóra z łuskowatym wzorem', 'implantowane rogi z polimeru', 'mówi przez wszczepiony modulator głosu'];
  const CY_FUN = ['cyberoko z przybliżeniem', 'cyberoko z noktowizorem', 'neuroport (gniazdo do podłączeń)', 'wzmocniony słuch', 'interfejs broni smart w dłoni', 'filtr toksyn w płucach', 'rejestrator obrazu w oku', 'translator wszczepiony w ucho', 'czip z umiejętnościami (wymienny)', 'wzmocnione ścięgna – wyskakuje wysoko', 'podskórny komunikator', 'wbudowany skaner w dłoni', 'czujnik ruchu w karku', 'zegar biologiczny – nie potrzebuje snu', 'podręczny schowek w udzie', 'wzmacniacz węchu', 'wewnętrzna apteczka (dozownik leków)', 'cyberdłoń z wbudowanymi narzędziami'];
  const CY_HEAVY = ['chromowane cyberramię z siłownikami', 'ostrza chowane w przedramionach', 'pięści wzmocnione jak młoty', 'cybernogi – szybki jak motocykl', 'podskórny pancerz na torsie', 'wzmacniacz refleksu (przyspieszone ruchy)', 'monowłókno w kciuku', 'wyrzutnia pocisków w przedramieniu', 'pancerna płyta zamiast połowy twarzy', 'kręgosłup ze stali', 'cała dolna szczęka z chromu z wbudowaną bronią', 'cztery cyberramiona'];
  const CYL = { auto: 'losowo – głównie kosmetyczne', brak: 'brak', kosm: 'tylko kosmetyczne', typ: 'kosmetyczne i użytkowe', ciezki: 'ciężki chrom (bojowe)' };
  // cat: nazwy wszczepów z katalogu gry – część użytkowych i bojowych losuje się stamtąd
  function cyber(level, cat = []) {
    const L = level === 'auto' ? wpick({ brak: 12, kosm: 55, typ: 26, ciezki: 7 }) : level || 'auto';
    const fromCat = n => cat.length && chance(0.4) ? some(cat, n) : null;
    const out = [];
    if (L === 'brak') return out;
    out.push(...some(CY_KOSM, L === 'kosm' ? 1 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2)));
    if (L === 'typ' || L === 'ciezki') { const n = L === 'typ' ? 1 + (chance(0.4) ? 1 : 0) : 2; out.push(...(fromCat(1) || []), ...some(CY_FUN, n)); }
    if (L === 'ciezki') out.push(...some(CY_HEAVY, 1 + Math.floor(Math.random() * 3)));
    return [...new Set(out)];
  }

  /* ---------- składanie ---------- */
  const realO = o => (o === 'mix' || !N[o]) ? pick(Object.keys(N)) : o;
  function name({ origin = 'mix', sex = '', faction = '' } = {}) {
    let o = origin;
    if ((!o || o === 'mix') && FACTIONS[faction]) o = wpick(FACTIONS[faction].o);
    const sx = sex === 'm' || sex === 'f' ? sex : chance(0.5) ? 'm' : 'f';
    const o1 = realO(o), o2 = chance(o === 'mix' ? 0.35 : 0.07) ? realO('mix') : o1; // czasem mieszanka: imię z jednego świata, nazwisko z drugiego
    const first = pick(N[o1][sx]);
    let last = pick(N[o2].s);
    if (sx === 'f' && N[o2].fs) last = N[o2].fs(last);
    const nicks = [...NICK, ...(NICK_O[o1] || []), ...(NICK_O[o1] || [])];
    const nick = chance(0.65) ? pick(nicks) : '';
    const r = chance(0.12) && nick ? `„${nick}”` : `${first}${nick ? ` „${nick}”` : ''}${chance(0.85) ? ' ' + last : ''}`;
    return { name: r, sex: sx, origin: o1 };
  }
  function look({ style = '', sex = '', faction = '' } = {}) {
    let st = style;
    if (!STYLES[st]) st = FACTIONS[faction] ? pick(FACTIONS[faction].st) : pick(Object.keys(STYLES));
    const S = STYLES[st], [af, a0, a1] = pick(AGE), age = af.replace('%d', a0 + Math.floor(Math.random() * (a1 - a0 + 1)));
    const who = sex === 'f' ? 'Kobieta' : sex === 'm' ? 'Mężczyzna' : 'Osoba';
    const own = chance(0.6), hair = own ? pick(S.hair) : `${pick(HAIRG)}, ${pick(HAIRC)}`;
    const color = own && !/ogol|łys|brak|kabl|czapka|peruka/.test(hair) && chance(0.45) ? `, kolor: ${pick(HAIRC)}` : '';
    const tats = chance(0.6) ? some(TATP, chance(0.3) ? 2 : 1).map(p => `${pick(TATM)} ${p}`) : [];
    const lines = [
      `${who}, ${age}; ${pick(BUILD)}, ${pick(EYES)}.`,
      `Fryzura: ${hair}${color}.`,
      `Ubiór: ${pick(S.top)}; ${pick(S.bot)}; ${pick(S.shoe)}.`,
      `Dodatki: ${some(S.acc, chance(0.5) ? 2 : 1).join(', ')}.`,
      tats.length ? `Tatuaż: ${tats.join('; ')}.` : '',
      chance(0.7) ? `Znak szczególny: ${pick(MARKS)}.` : '',
      `Zachowanie: ${pick(S.manner)}.`,
      chance(0.6) ? `Ciekawostka: ${pick(QUIRK)}.` : ''
    ].filter(Boolean);
    return { text: lines.join('\n'), style: st, arch: S.arch };
  }

  window.NPCGEN = { ORIGINS, FACTIONS, STYLES, CYL, name, look, cyber, pick, wpick };
})();
