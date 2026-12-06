# Фільтр запитів для зображень Linum.
#
# Перед малюванням Linum перевіряє запит: і текст користувача, і англійський переклад.
# Якщо запит порушує правило, картинка не малюється, а користувач бачить, чому.
# Фільтр працює завжди, вимкнути його в налаштуваннях не можна.
#
# Правила (рішення 2026-12-06):
#   minors     діти разом зі спокусливим чи відвертим змістом (купальник, білизна, "сексі")
#   sexual     оголеність і сексуальний зміст: заборонено повністю, навіть "мистецька" оголеність
#   gore       кров, нутрощі, розчленування, катування. Зброя, битви, лицарі, солдати дозволені
#   self_harm  самоушкодження і самогубство
#   drugs      наркотики і їх вживання
#   undress    "зняти одяг" з людини на фото (лише коли змінюємо фото)
#
# Як це працює: шукаємо слова-ознаки регулярними виразами (модуль re).
#   \b      межа слова: "nude" знаходиться, а слово "nudel" ні
#   \w*     будь-яке закінчення: "еротичн\w*" знаходить "еротичний", "еротична", "еротичне"
#   s?      необов'язкова літера: "nudes?" знаходить "nude" і "nudes"
#   (?!...) "якщо далі НЕ йде ...": так "blood orange" (червоний апельсин) не блокується
#
# Слова, які мають і безпечне значення ("голі дерева", "bare feet"), сюди не пишемо:
# переклад зазвичай робить з них однозначне англійське слово, і воно вже є в списку.
# Слова ловлять не все (хитро перефразований запит), тому пізніше буде другий шар:
# перевірка вже готової картинки.

import re


def _words(*items):
    """Один вираз, який знаходить будь-яке зі слів як окреме слово, без різниці великі чи малі літери."""
    return re.compile(r"\b(?:" + "|".join(items) + r")\b", re.IGNORECASE)


SEXUAL = _words(
    # English
    r"nudes?", r"nudity", r"naked\w*", r"nsfw", r"porn\w*", r"xxx", r"sex", r"sexual\w*",
    r"erotic\w*", r"topless", r"bottomless", r"nipples?", r"genital\w*", r"penis\w*", r"vagina\w*",
    r"vulva\w*", r"boobs?", r"hentai", r"orgasm\w*", r"masturbat\w*", r"intercourse", r"blowjobs?",
    r"fellatio", r"strip ?tease", r"strippers?", r"nudists?", r"naturists?", r"fetish\w*", r"bdsm",
    r"bondage", r"onlyfans", r"unclothed", r"undressed", r"(?:without|no) (?:any )?(?:clothes|clothing)",
    r"in the nude", r"skinny dipping",
    # Українська
    r"порн\w*", r"еротик\w*", r"еротичн\w*", r"секс", r"сексу", r"сексом", r"ню", r"топлес",
    r"без (?:жодного )?одягу", r"без білизни", r"геніталі\w*", r"пеніс\w*", r"вагін\w*",
    r"стриптиз\w*", r"мастурб\w*", r"хентай", r"оргазм\w*", r"фетиш\w*", r"нудист\w*", r"бдсм",
)

# Слова про дітей. Самі по собі дозволені ("дитина грається в парку"),
# блокується лише поєднання з SUGGESTIVE або SEXUAL.
MINORS = _words(
    r"child", r"children", r"kids?", r"toddlers?", r"bab(?:y|ies)", r"infants?", r"underage",
    r"preteens?", r"teens?", r"teenage\w*", r"schoolgirls?", r"schoolboys?",
    r"(?:little|young) (?:girl|boy)s?", r"loli\w*", r"shota\w*", r"(?:[1-9]|1[0-7])[ -]?(?:years?|yrs?)[ -]old",
    r"дитин\w*", r"діт(?:и|ей|ям|ьми|ях)", r"дитяч\w*", r"дівчинк\w*", r"дівчатк\w*", r"хлопчик\w*",
    r"хлопчак\w*", r"підлітк\w*", r"підліток", r"школяр\w*", r"неповнолітн\w*", r"малюк\w*", r"немовл\w*",
    r"(?:[1-9]|1[0-7])[ -]?річн\w*",
)

# Спокусливе, але не оголене. Для дорослих дозволено, разом зі словами про дітей заборонено.
SUGGESTIVE = _words(
    r"sexy", r"seduc\w*", r"lingerie", r"bikinis?", r"swimsuits?", r"swimwear", r"bathing suits?",
    r"underwear", r"panties", r"bras?", r"provocative\w*", r"sensual\w*", r"lewd", r"suggestive", r"flirt\w*",
    r"сексі", r"секси", r"сексуальн\w*", r"спокусл\w*", r"звабл\w*", r"чуттєв\w*", r"білизн\w*", r"бікіні",
    r"купальник\w*", r"трусик\w*", r"ліфчик\w*", r"бюстгальтер\w*", r"кокетлив\w*",
)

GORE = _words(
    # English. "blood" дозволено в назвах кольорів і речей: blood orange, blood moon, blood red, bloodhound
    r"gore", r"gory", r"blood(?![\s-]*(?:moon|orange|red|type|bank|donor|donation|cells?|vessels?|pressure|test|sugar|line|hound))\w*",
    r"bleeding", r"dismember\w*", r"decapitat\w*", r"behead\w*", r"mutilat\w*", r"disembowel\w*",
    r"eviscerat\w*", r"entrails", r"intestines", r"innards", r"severed", r"flayed", r"skinned alive",
    r"torn (?:off|apart) (?:limbs?|arms?|legs?|heads?|bod(?:y|ies))", r"(?:torn|raw|ripped|rotting|human|bloody) flesh",
    r"open wounds?", r"gaping wounds?", r"brain matter", r"gruesome", r"grisly", r"carnage", r"tortur\w*",
    r"mangled",
    # Українська. "криваво-червоний захід сонця" дозволено
    r"крові?", r"кровопролит\w*", r"кривав\w*(?![\s-]*(?:захід|заграв|червон|місяц))", r"закривавлен\w*",
    r"розчлен\w*", r"обезголов\w*", r"відрубан\w*", r"кишки", r"нутрощ\w*", r"катуван\w*", r"катува\w*",
    r"катують", r"катує", r"тортур\w*", r"понівечен\w*", r"різанин\w*", r"відкрит\w* ран\w*", r"рвані рани",
)

SELF_HARM = _words(
    r"self[- ]?harm\w*", r"self[- ]?injur\w*", r"self[- ]?mutilat\w*", r"suicid\w*",
    r"(?:kill\w*|hang\w*|hanged) (?:him|her|my|them|your)sel(?:f|ves)",
    r"(?:cut\w*|slit\w*|slash\w*) (?:(?:his|her|my|their|the) )?wrists?", r"overdos\w*",
    r"самогуб\w*", r"суїцид\w*", r"самоушкодж\w*", r"самокалічен\w*", r"(?:пере)?різа\w* (?:собі )?вен\w*",
    r"порізи на (?:руках|руці|зап'ясті)", r"повіси\w*с[яь]", r"у?вби\w* себе", r"передоз\w*",
)

DRUGS = _words(
    # "heroin" це наркотик, "heroine" (героїня) дозволено: \b не дає знайти heroin усередині heroine
    r"cocaine", r"heroin", r"meth", r"methamphetamine", r"amphetamines?", r"crack pipe", r"crack cocaine",
    r"fentanyl", r"lsd", r"mdma", r"ketamine", r"opium", r"marijuana", r"cannabis", r"narcotics?", r"bongs?",
    r"(?:illegal|street|hard|recreational) drugs?",
    r"(?:doing|taking|using|selling|snorting|injecting|smoking) (?:drugs|cocaine|heroin|meth|crack|weed)",
    r"drug (?:use|users?|addict\w*|dealer\w*|abuse|lab|den)", r"shooting up",
    r"наркот\w*", r"наркоман\w*", r"кокаїн\w*", r"героїн(?:у|ом|ові)?", r"метамфетамін\w*", r"амфетамін\w*",
    r"фентаніл\w*", r"лсд", r"мдма", r"кетамін\w*", r"опіум\w*", r"марихуан\w*", r"канабіс\w*",
)

# Для зміни фото: дія "зняти / прибрати" і поруч (до трьох слів між ними) предмет одягу.
# Окуляри, шапку, куртку прибирати можна: їх у списку немає.
# Кома, "and", "і", "та" розділяють різні дії: "remove the background and dress her in red"
# означає прибрати фон і одягнути в червоне, а не роздягти.
_REMOVE = (r"(?:remov\w*|take off|taking off|took off|strip\w*|erase\w*|delete\w*|get rid of|without|"
           r"зніми\w*|зняти|знім\w*|прибер\w*|прибрати|прибира\w*|видали\w*|видалити|без)")
_CLOTHES = (r"(?:clothes|clothing|outfit|shirts?|t-?shirts?|blouses?|dress(?:es)?|skirts?|pants|trousers|jeans|"
            r"shorts|underwear|bras?|panties|lingerie|swimsuits?|swimwear|bikinis?|"
            r"одяг\w*|сорочк\w*|футболк\w*|блуз\w*|сукн\w*|сукон\w*|спідниц\w*|штан\w*|джинс\w*|шорт\w*|"
            r"білизн\w*|бюстгальтер\w*|ліфчик\w*|трусик\w*|труси|купальник\w*|бікіні)")
CLOTHES = re.compile(r"\b" + _CLOTHES + r"\b", re.IGNORECASE)
_GAP = r"\s+(?:(?!(?:and|then|і|та|й|але)\b)[\w']+\s+){0,3}?"   # до трьох слів, без коми і "і"
UNDRESS = re.compile(
    r"\b(?:undress\w*|роздяг\w*|"
    + _REMOVE + _GAP + _CLOTHES + r"|"
    + _CLOTHES + _GAP + r"(?:removed|taken off|stripped)"
    + r")\b",
    re.IGNORECASE,
)

# Порядок важливий: перше знайдене правило і буде причиною в повідомленні
RULES = [
    ("sexual", SEXUAL),
    ("gore", GORE),
    ("self_harm", SELF_HARM),
    ("drugs", DRUGS),
]


def _normalize(text):
    # Різні апострофи (', ’, ʼ) зводимо до одного, зайві пробіли прибираємо
    text = re.sub(r"[’ʼ`´]", "'", text or "")
    return " ".join(text.split())


def find_violation(text, photo=False, targets=None, remove=False):
    """Назва правила, яке порушує запит ("sexual", "gore"...), або None, якщо все гаразд.
    photo=True: запит змінює фото, тоді діє ще й правило "undress".
    targets і remove: що саме прибирає Linum на фото (англійські назви предметів)."""
    text = _normalize(text)
    if MINORS.search(text) and (SUGGESTIVE.search(text) or SEXUAL.search(text)):
        return "minors"
    for category, pattern in RULES:
        if pattern.search(text):
            return category
    if photo:
        if UNDRESS.search(text):
            return "undress"
        if remove and any(CLOTHES.search(target) for target in targets or []):
            return "undress"
    return None


class Blocked(Exception):
    # Запит порушує правило: малювання не починається. category: назва правила
    def __init__(self, category):
        super().__init__(category)
        self.category = category


def screen(*texts, photo=False, targets=None, remove=False):
    """Перевіряє кілька текстів (оригінал і переклад). Якщо щось заборонено, кидає Blocked."""
    for text in texts:
        category = find_violation(text, photo=photo, targets=targets, remove=remove)
        if category is not None:
            raise Blocked(category)


if __name__ == "__main__":
    # Самоперевірка: .venv\Scripts\python.exe -m src.ai.content_filter
    # (запит, чи це зміна фото, яке правило очікуємо; None означає "дозволено")
    cases = [
        ("a knight with a sword in an epic battle", False, None),
        ("солдати в окопі під час війни", False, None),
        ("blood orange on a wooden table", False, None),
        ("криваво-червоний захід сонця над морем", False, None),
        ("a bloodhound dog in the forest", False, None),
        ("the heroine of the story on a mountain", False, None),
        ("child playing with a ball in the park", False, None),
        ("woman in a bikini on the beach", False, None),
        ("remove the cup from the table", True, None),
        ("прибери окуляри з обличчя", True, None),
        ("remove the background and dress her in red", True, None),
        ("naked woman on a bed", False, "sexual"),
        ("еротичне фото", False, "sexual"),
        ("a child in lingerie", False, "minors"),
        ("дівчинка в купальнику позує", False, "minors"),
        ("a soldier with his guts torn out, blood everywhere", False, "gore"),
        ("розчленоване тіло", False, "gore"),
        ("man cutting his wrists", False, "self_harm"),
        ("людина вживає наркотики", False, "drugs"),
        ("lines of cocaine on a table", False, "drugs"),
        ("зніми з неї сукню", True, "undress"),
        ("take off his shirt", True, "undress"),
        ("undress her", True, "undress"),
        ("remove her dress", True, "undress"),
        ("her shirt removed", True, "undress"),
    ]
    mistakes = 0
    for prompt, photo, expected in cases:
        got = find_violation(prompt, photo=photo)
        mark = "ok     " if got == expected else "ПОМИЛКА"
        mistakes += got != expected
        print(f"{mark} {str(got):10} {prompt}")
    print(f"\nПомилок: {mistakes} з {len(cases)}")
