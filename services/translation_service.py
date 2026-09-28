"""Local BIM glossary translations.

This is a placeholder so a real translation API can be connected later.
It does not call an external translation service and only covers the
predefined SignBridge vocabulary.
"""

GLOSS = {
    "hello": {"en": "Hello", "ms": "Helo", "zh": "你好", "ta": "வணக்கம்"},
    "thank_you": {"en": "Thank You", "ms": "Terima kasih", "zh": "谢谢", "ta": "நன்றி"},
    "yes": {"en": "Yes", "ms": "Ya", "zh": "是", "ta": "ஆம்"},
    "no": {"en": "No", "ms": "Tidak", "zh": "不", "ta": "இல்லை"},
    "help": {"en": "Help", "ms": "Tolong", "zh": "帮忙", "ta": "உதவி"},
    "sorry": {"en": "Sorry", "ms": "Maaf", "zh": "对不起", "ta": "மன்னிக்கவும்"},
    "please": {"en": "Please", "ms": "Tolong", "zh": "请", "ta": "தயவுசெய்து"},
    "water": {"en": "Water", "ms": "Air", "zh": "水", "ta": "தண்ணீர்"},
    "food": {"en": "Food", "ms": "Makanan", "zh": "食物", "ta": "உணவு"},
    "hospital": {"en": "Hospital", "ms": "Hospital", "zh": "医院", "ta": "மருத்துவமனை"},
    "school": {"en": "School", "ms": "Sekolah", "zh": "学校", "ta": "பள்ளி"},
    "home": {"en": "Home", "ms": "Rumah", "zh": "家", "ta": "வீடு"},
    "emergency": {"en": "Emergency", "ms": "Kecemasan", "zh": "紧急", "ta": "அவசரம்"},
    "good": {"en": "Good", "ms": "Baik", "zh": "好", "ta": "நல்லது"},
    "need": {"en": "Need", "ms": "Perlu", "zh": "需要", "ta": "தேவை"},
    "stop": {"en": "Stop", "ms": "Berhenti", "zh": "停", "ta": "நிறுத்து"},
}

LANGUAGE_ALIASES = {
    "en": "en",
    "english": "en",
    "ms": "ms",
    "bm": "ms",
    "malay": "ms",
    "bahasa": "ms",
    "zh": "zh",
    "cn": "zh",
    "mandarin": "zh",
    "chinese": "zh",
    "ta": "ta",
    "tamil": "ta",
}


def normalize_language(target_language):
    key = str(target_language or "en").strip().lower()
    return LANGUAGE_ALIASES.get(key, "en")


def translate_text(text, target_language, sign_id=None):
    """Return glossary text for a known BIM sign.

    Unknown classes are returned unchanged. They are not sent to a
    translation API and are not given an invented translation.
    """
    language = normalize_language(target_language)
    row = GLOSS.get(sign_id) if sign_id else None
    if row:
        return row.get(language) or row["en"]
    return text or ""


def translations_for(sign_id):
    row = GLOSS.get(sign_id)
    if not row:
        return None
    return dict(row)
