from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(name: str) -> str:
    return (ROOT / name).read_text(encoding="utf-8")


def test_iypt_2027_delivery_files_exist():
    html = read("index.html")
    assert "IYPT 2027" in html
    assert "IYPT 2026" not in html
    for name in [
        "style.css", "app.js", "physics-model.js", "three-scene.js",
        "data-export.js", "state-codec.js", "README.md", "physics.md",
        "tests.html", "package.json", "favicon.svg", "test-results.md",
    ]:
        assert (ROOT / name).is_file(), name


def test_true_threejs_scene_contract():
    html = read("index.html")
    scene = read("three-scene.js")
    assert 'id="threeMount"' in html
    assert 'id="apparatusCanvas"' not in html
    assert "three@0.180.0" in html
    for marker in ["WebGLRenderer", "PerspectiveCamera", "OrbitControls", "resetView"]:
        assert marker in scene


def test_modes_controls_and_outputs_exist():
    html = read("index.html")
    for element_id in [
        "frequencyMode", "manualP", "manualQ", "manualModeBadge", "modelMode",
        "supportSpacing", "upperLength", "lowerLength", "mass", "gravity",
        "ampX", "ampY", "phase", "gammaX", "gammaY", "maxDenominator",
        "ratioTolerance", "playPause", "stepOnce", "resetSim", "clearTrail",
        "resetView", "toggleTrail", "toggleGhosts", "toggleHelpers",
        "traceCanvas", "seriesCanvas", "downloadCsv", "exportPng", "copySummary",
        "omegaXVal", "omegaYVal", "ratioVal", "closureVal", "constraintMaxVal",
    ]:
        assert f'id="{element_id}"' in html, element_id
    assert "目前頻率比由使用者指定，並非由Y形擺幾何自動推導" in html


def test_model_boundaries_are_explicit():
    html = read("index.html")
    for phrase in [
        "小振幅近似誤差開始增加", "解耦非線性近似",
        "不是完整含質量結點、繩張力耦合與三維約束的精確模型",
        "上方兩繩等長", "固定點等高", "結點質量可忽略",
        "繩不可伸長", "始終張緊", "結點摩擦", "繩質量",
        "空氣阻力", "固定點不對稱", "大振幅效應",
    ]:
        assert phrase in html, phrase


def test_export_and_url_contract():
    app = read("app.js")
    exporter = read("data-export.js")
    codec = read("state-codec.js")
    assert "time_s,x_m,y_m,z_m,vx_m_s,vy_m_s,mode,parameters" in exporter
    assert "samplesToCsv" in app and "toBlob" in app
    assert "encodeState" in app and "replaceState" in app
    assert "navigator.clipboard" in app
    assert "PARAMETER_KEYS" in exporter and "ENUMS" in codec


def test_accessibility_mobile_and_math_contract():
    html = read("index.html")
    css = read("style.css")
    assert 'lang="zh-Hant"' in html
    assert 'aria-live="polite"' in html
    assert "mathjax@3.2.2" in html
    assert "overflow-x: hidden" in css
    assert ":focus-visible" in css
    assert "@media (max-width: 760px)" in css
    assert "@media (prefers-reduced-motion: reduce)" in css
    assert "touch-action" in css


def test_standalone_public_scope_has_no_parent_repo_dependency():
    html = read("index.html")
    readme = read("README.md")
    combined = html + readme
    assert "../../webpages" not in combined
    assert "ai-coding-tools-free-comparison" not in combined
    assert "C:/Users" not in combined
    assert "raw_html" not in combined
    assert "toeic" not in combined.lower()
