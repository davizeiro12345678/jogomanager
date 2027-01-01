/**
 * Names for the athletes the game generates in the leagues of `more-leagues.json`, by country.
 * A country that already has names in `src/game/data/names.ts` points to them; the others use
 * given names and surnames that are common there, never the full name of a known player.
 */
export const COUNTRY_NAMES = {
  Alemanha: "ger",
  Turquia: "tur",
  Portugal: "por",
  Romênia: "rou",
  Tchéquia: "cze",
  Escócia: "sco",
  Argentina: "arg",
  Dinamarca: "den",
  Noruega: "nor",
  Holanda: "ned",
  Grécia: "gre",
  Suécia: "swe",
  Suíça: "sui",
  Áustria: "aut",
  "Coreia do Sul": "kor",
  Egito: "egy",
  "África do Sul": "rsa",
  "Arábia Saudita": "sau",
  "Emirados Árabes": "uae",
  Catar: "qat",
  Tailândia: "tha",
  Paraguai: "par",
  Brasil: "bra",
  // Same language and largely the same names as the neighbour.
  Chipre: "gre",
  Montenegro: "srb",
  Moldávia: "rou",
  "San Marino": "ita",
  Kosovo: "Albânia",
  Rússia: [
    "Aleksandr,Dmitri,Sergei,Ivan,Maksim,Nikita,Artyom,Kirill,Danil,Yegor,Roman,Vladislav,Pavel,Andrei,Ilya",
    "Ivanov,Smirnov,Kuznetsov,Popov,Sokolov,Lebedev,Kozlov,Novikov,Morozov,Volkov,Pavlov,Semyonov,Fyodorov,Belov,Tarasov",
  ],
  Hungria: [
    "Bence,Máté,Levente,Ádám,Dániel,Balázs,Gergő,Márton,Zsolt,Tamás,Kristóf,Botond,Áron,Norbert,Péter",
    "Nagy,Kovács,Tóth,Szabó,Horváth,Varga,Kiss,Molnár,Németh,Farkas,Balogh,Papp,Takács,Juhász,Lakatos",
  ],
  Eslováquia: [
    "Martin,Peter,Michal,Jakub,Tomáš,Lukáš,Samuel,Adam,Filip,Marek,Patrik,Matúš,Erik,Dávid,Juraj",
    "Horváth,Kováč,Varga,Tóth,Nagy,Baláž,Molnár,Balog,Novák,Polák,Gajdoš,Lukáč,Hudák,Oravec,Hruška",
  ],
  Eslovênia: [
    "Luka,Jan,Žan,Nejc,Matic,Rok,Jaka,Anže,Miha,Tilen,Gašper,Aljaž,Blaž,David,Urban",
    "Novak,Horvat,Kovačič,Krajnc,Zupančič,Potočnik,Mlakar,Kos,Vidmar,Golob,Turk,Kralj,Božič,Hribar,Kotnik",
  ],
  Bulgária: [
    "Georgi,Ivan,Dimitar,Nikolay,Martin,Aleksandar,Stefan,Petar,Kristiyan,Todor,Viktor,Boris,Hristo,Yordan,Kaloyan",
    "Ivanov,Georgiev,Dimitrov,Petrov,Nikolov,Todorov,Stoyanov,Marinov,Kolev,Iliev,Angelov,Vasilev,Popov,Hristov,Atanasov",
  ],
  Estônia: [
    "Markus,Rasmus,Karl,Kristjan,Martin,Siim,Taavi,Robert,Oliver,Henri,Mihkel,Sander,Kaspar,Artur,Joosep",
    "Tamm,Saar,Sepp,Mägi,Kask,Kukk,Rebane,Ilves,Pärn,Koppel,Luik,Oja,Raud,Kuusk,Laur",
  ],
  "País de Gales": [
    "Dylan,Rhys,Owen,Ieuan,Gethin,Callum,Morgan,Iwan,Harri,Llewelyn,Tomos,Jac,Ethan,Cai,Elis",
    "Jones,Williams,Davies,Evans,Thomas,Roberts,Lewis,Hughes,Morgan,Griffiths,Edwards,Owen,Price,Rees,Parry",
  ],
  "Irlanda do Norte": [
    "Conor,Jamie,Ryan,Caolan,Aaron,Stephen,Jordan,Paddy,Kyle,Matthew,Ciaran,Rory,Shea,Lee,Andrew",
    "McLaughlin,Campbell,Kelly,Johnston,Wilson,Doherty,Gallagher,Quinn,Hamilton,Robinson,McKenna,Stewart,O'Neill,Magee,Donnelly",
  ],
  Azerbaijão: [
    "Elvin,Rashad,Tural,Orxan,Kamran,Emin,Ramil,Vüsal,Nicat,Elnur,Fuad,Murad,Cavid,Samir,Ilkin",
    "Məmmədov,Əliyev,Həsənov,Hüseynov,Quliyev,İsmayılov,Abdullayev,Cəfərov,Rzayev,Nəsirov,Babayev,Səfərov,Mustafayev,Kərimov,Qasımov",
  ],
  Albânia: [
    "Arben,Ardit,Endri,Klajdi,Erion,Altin,Besart,Flamur,Gentian,Ilir,Kristi,Lorik,Mergim,Redon,Valon",
    "Hoxha,Shehu,Gjoka,Prifti,Dervishi,Leka,Krasniqi,Berisha,Gashi,Morina,Kola,Marku,Zeneli,Hasani,Rama",
  ],
  "Macedônia do Norte": [
    "Filip,Stefan,Aleksandar,Bojan,Darko,Goran,Kire,Marko,Nikola,Petar,Risto,Viktor,Zoran,Dejan,Martin",
    "Stojanovski,Petrovski,Nikolovski,Trajkovski,Dimitrov,Angelovski,Jovanovski,Mitrevski,Ristovski,Georgievski,Ilievski,Markovski,Kostovski,Naumovski,Todorovski",
  ],
  Letônia: [
    "Artūrs,Jānis,Kristaps,Mārtiņš,Roberts,Edgars,Raivis,Emīls,Dāvis,Rihards,Markuss,Oskars,Toms,Kārlis,Renārs",
    "Bērziņš,Kalniņš,Ozoliņš,Jansons,Liepiņš,Krūmiņš,Balodis,Zariņš,Pētersons,Vītols,Kļaviņš,Kārkliņš,Eglītis,Lācis,Vanags",
  ],
  Lituânia: [
    "Lukas,Mantas,Tomas,Domantas,Paulius,Justas,Karolis,Matas,Rokas,Dovydas,Edvinas,Gytis,Ignas,Vytautas,Nojus",
    "Kazlauskas,Petrauskas,Jankauskas,Stankevičius,Vasiliauskas,Žukauskas,Butkus,Paulauskas,Urbonas,Navickas,Ramanauskas,Balčiūnas,Rimkus,Šimkus,Gudaitis",
  ],
  Cazaquistão: [
    "Askhat,Bauyrzhan,Daniyar,Yerlan,Nurlan,Timur,Aibek,Sultan,Madi,Arman,Ruslan,Adil,Talgat,Yerkebulan,Dinmukhamed",
    "Akhmetov,Nurgaliyev,Omarov,Suleimenov,Ibrayev,Zhumabekov,Kassymov,Abdrakhmanov,Baimukhanov,Tulegenov,Seitkali,Iskakov,Mukanov,Ospanov,Sadykov",
  ],
  Uzbequistão: [
    "Aziz,Bekzod,Jasur,Sardor,Otabek,Sherzod,Dostonbek,Ulugbek,Islom,Rustam,Farrukh,Temur,Jamshid,Shohruh,Akmal",
    "Karimov,Rahimov,Yusupov,Tursunov,Saidov,Rashidov,Ergashev,Hamidov,Nazarov,Abdullayev,Umarov,Mirzayev,Ismoilov,Qodirov,Norboyev",
  ],
  Belarus: [
    "Aleksei,Andrei,Artem,Dmitri,Yegor,Ilya,Kirill,Maksim,Nikita,Pavel,Roman,Sergei,Vladislav,Yevgeni,Denis",
    "Kovalev,Novik,Savitski,Klimovich,Karpovich,Zhuk,Kozlov,Morozov,Sidorenko,Bondarenko,Lukashevich,Vasilevich,Gavrilovich,Pashkevich,Kravchenko",
  ],
  "Ilhas Faroé": [
    "Jákup,Hans,Pætur,Magnus,Rógvi,Árni,Bárður,Høgni,Jóannes,Tróndur,Símun,Andrias,Poul,Heðin,Sølvi",
    "Joensen,Hansen,Jacobsen,Olsen,Petersen,Poulsen,Johannesen,Thomsen,Nielsen,Djurhuus,Danielsen,Mortensen,Samuelsen,Dam,Justinussen",
  ],
  Geórgia: [
    "Giorgi,Luka,Nika,Davit,Levan,Irakli,Saba,Otar,Lasha,Zurab,Tornike,Vakhtang,Beka,Shota,Mate",
    "Beridze,Gelashvili,Kapanadze,Maisuradze,Giorgadze,Lomidze,Tsiklauri,Bolkvadze,Kvaratskhelia,Chkheidze,Nozadze,Mikeladze,Abashidze,Gogoladze,Khutsishvili",
  ],
  "Bósnia e Herzegovina": [
    "Amar,Adnan,Edin,Emir,Haris,Jasmin,Kenan,Mirza,Nermin,Senad,Tarik,Dario,Marko,Nikola,Luka",
    "Hodžić,Hadžić,Kovačević,Petrović,Delić,Begić,Marić,Mujić,Halilović,Savić,Babić,Bašić,Omerović,Tomić,Jukić",
  ],
  Malta: [
    "Luke,Matthew,Andrew,Jake,Joseph,Karl,Michael,Neil,Paul,Ryan,Steve,Kurt,Daniel,Nicholas,Clayton",
    "Borg,Camilleri,Vella,Farrugia,Zammit,Galea,Micallef,Grech,Attard,Spiteri,Azzopardi,Mifsud,Caruana,Fenech,Pace",
  ],
  Camarões: [
    "Jean,Pierre,Christian,Arnaud,Yvan,Franck,Serge,Cédric,Fabrice,Junior,Olivier,Landry,Hervé,Boris,Ulrich",
    "Mbarga,Nkomo,Essomba,Fotso,Kamga,Ngono,Tchoupo,Abena,Eyenga,Manga,Nana,Owona,Talla,Zambo,Atangana",
  ],
  Luxemburgo: [
    "Tim,Luca,Ben,Max,Yannick,Laurent,Kevin,Mathias,Gilles,David,Tom,Dany,Eric,Philippe,Marc",
    "Schmit,Muller,Weber,Hoffmann,Wagner,Thill,Schneider,Reuter,Klein,Kieffer,Kremer,Da Silva,Dos Santos,Welter,Meyer",
  ],
  Gibraltar: [
    "Liam,Lee,Kian,Jamie,Ethan,Julian,Nicholas,Anthony,Tjay,Louie,Graeme,Aaron,Evan,Mark,Jayce",
    "Garcia,Martinez,Ramirez,Olivero,Pozo,Santos,Hernandez,Chipolina,Bosio,Montegriffo,Casciaro,Britto,Ronan,Annesley,Peacock",
  ],
  Bahrein: [
    "Ali,Ahmed,Abdulla,Mohamed,Hassan,Hussain,Isa,Khalid,Mahdi,Salman,Yusuf,Jassim,Rashid,Sayed,Komail",
    "Al-Aswad,Al-Doseri,Al-Khalidi,Al-Hashemi,Al-Mannai,Al-Buainain,Al-Shaikh,Al-Sabaa,Madan,Marhoon,Al-Romaihi,Al-Khatal,Al-Wadaei,Haram,Al-Humaidan",
  ],
  Tanzânia: [
    "Juma,Hamisi,Salum,Rashidi,Abdallah,Shabani,Mussa,Iddi,Ally,Hassan,Selemani,Kelvin,Erasto,Novatus,Baraka",
    "Mwakyusa,Mushi,Massawe,Kimaro,Mwinyi,Mhagama,Shayo,Lyimo,Mollel,Mfinanga,Kapombe,Nyoni,Mbwana,Msangi,Kessy",
  ],
  Quirguistão: [
    "Azamat,Nurlan,Bakyt,Ulan,Emir,Kairat,Eldar,Adilet,Beknaz,Tamerlan,Maksat,Aizar,Mirlan,Daniel,Ernist",
    "Asanov,Abdykadyrov,Mamatov,Toktogulov,Sydykov,Osmonov,Kadyrov,Alymkulov,Beishenaliev,Dzhumabaev,Moldoev,Usubaliev,Isakov,Turdubaev,Bekboev",
  ],
  Nicarágua: [
    "Carlos,Luis,José,Juan,Miguel,Kevin,Byron,Jason,Henry,Marlon,Bryan,Erick,Óscar,Ariel,Jorge",
    "López,García,Martínez,Hernández,Pérez,González,Chavarría,Ruiz,Flores,Mendoza,Gutiérrez,Reyes,Téllez,Zeledón,Montenegro",
  ],
  Botsuana: [
    "Kabelo,Thabang,Mothusi,Tumisang,Lebogang,Onkabetse,Thato,Tebogo,Kagiso,Omaatla,Gape,Tshepo,Mpho,Boitumelo,Lesego",
    "Mogapi,Seleka,Ditsele,Molefe,Gaolaolwe,Mokgosi,Sesinyi,Orebonye,Kgosi,Motlhabane,Ramatlapeng,Thapelo,Modise,Phiri,Moatlhaping",
  ],
};
