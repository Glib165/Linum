# Запуск програми Linum

import os
import sys
from pathlib import Path

# Переходимо в папку проєкту, щоб шляхи з config.py (outputs, models) працювали,
# навіть якщо програму запустили з іншої папки.
ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)

from src.frontend.single_instance import claim_window, watch_for_activation  # noqa: E402

listener = claim_window()
if listener is None:
    sys.exit(0)

# Повна версія (архів з сайту) несе все з собою: Ollama з моделями лежить у папці ollama,
# а маленькі моделі Hugging Face у models/huggingface. Тоді беремо їх звідти, а не з системи.
# Ollama слухає свій порт 11435, щоб не заважати Ollama, яка вже може бути встановлена.
# Це треба зробити до імпорту бібліотек, бо вони читають ці змінні при імпорті.
PORTABLE = (ROOT / "ollama" / "ollama.exe").exists()
if PORTABLE:
    os.environ["OLLAMA_HOST"] = "127.0.0.1:11435"
    os.environ["OLLAMA_MODELS"] = str(ROOT / "ollama" / "models")
    os.environ["HF_HOME"] = str(ROOT / "models" / "huggingface")

# Ярлики Windows (стільниця, меню «Пуск», ярлик поруч із папкою повної версії).
# - Повна версія при першому запуску або після переносу папки: створюємо ярлики з іконкою Linum.
# - Нова іконка (SHORTCUTS_VERSION змінилась): оновлюємо іконку в ярликах, які вже є,
#   і в повній версії, і в установленій через install.bat. Нових ярликів при цьому не додаємо:
#   якщо людина видалила ярлик зі стільниці, він не з'явиться знову.
# SHORTCUTS_VERSION змінюємо разом з іконкою (і APP_ID у src/frontend/taskbar.py).
SHORTCUTS_VERSION = "icon-linum-mark-v6"
if sys.platform == "win32":
    marker = ROOT / "data" / "shortcuts.txt"
    try:
        made_for = marker.read_text(encoding="utf-8")
    except OSError:
        made_for = ""
    if made_for != f"{ROOT}|{SHORTCUTS_VERSION}":
        import subprocess

        create = PORTABLE and made_for.split("|")[0] != str(ROOT)
        command = ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden",
                   "-File", str(ROOT / "scripts" / "create_shortcut.ps1")]
        if not create:
            command.append("-UpdateOnly")
        try:
            subprocess.Popen(command, creationflags=subprocess.CREATE_NO_WINDOW)
            marker.parent.mkdir(exist_ok=True)
            marker.write_text(f"{ROOT}|{SHORTCUTS_VERSION}", encoding="utf-8")
        except OSError:
            pass

# Запуск ярликом (pythonw.exe) іде без вікна терміналу, тож повідомлення й помилки
# пишемо в logs/linum.log, щоб їх можна було прочитати, якщо щось піде не так.
if sys.stdout is None or sys.stderr is None:
    Path("logs").mkdir(exist_ok=True)
    log = open("logs/linum.log", "a", encoding="utf-8", buffering=1)
    sys.stdout = sys.stderr = log

from src.frontend.gui import LinumApp  # noqa: E402

with listener:
    app = LinumApp()
    app.after(0, watch_for_activation, app, listener)
    app.mainloop()

# Після оновлення запускаємо Linum знову. Робимо це тут, коли старе вікно вже закрилось
# і звільнило свій "замок" (listener): інакше нова копія подумала б, що Linum уже відкритий.
if getattr(app, "restart_requested", False):
    import subprocess

    flags = ["-E", "-s"] if sys.flags.ignore_environment else []
    subprocess.Popen([sys.executable, *flags, str(ROOT / "main.py")], cwd=ROOT)
