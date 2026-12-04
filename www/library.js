/* ============================================================
   Kod Asistanı — Yerleşik kütüphane
   Gerçek yapay zekâ bağlı değilken de çalışan, geniş kod
   şablonları ve referans bilgisi. Model bağlıyken bu kayıtlar
   ilgili sorularda bağlam olarak modele verilir.
   ============================================================ */

window.KA_LIBRARY = {
  categories: [
    { id: "all", label: "Tümü", icon: "✨" },
    { id: "python", label: "Python", icon: "🐍" },
    { id: "unity", label: "Unity / C#", icon: "🎮" },
    { id: "godot", label: "Godot", icon: "🤖" },
    { id: "web", label: "Web", icon: "🌐" },
    { id: "react", label: "React / Mobil", icon: "⚛️" },
    { id: "dotnet", label: ".NET / C#", icon: "💠" },
    { id: "cpp", label: "C++", icon: "🔧" },
    { id: "java", label: "Java", icon: "☕" },
    { id: "sql", label: "SQL / Veri", icon: "🗄️" },
    { id: "git", label: "Git", icon: "🌿" },
    { id: "algo", label: "Algoritma", icon: "🧩" },
    { id: "go", label: "Go", icon: "🐹" },
    { id: "rust", label: "Rust", icon: "🦀" },
    { id: "php", label: "PHP", icon: "🐘" },
    { id: "devops", label: "DevOps", icon: "🛠️" },
  ],

  entries: [
    /* ---------------------------- PYTHON ---------------------------- */
    {
      id: "py-basics",
      cat: "python",
      title: "Python temel iskelet (fonksiyon, tip, hata)",
      desc: "Main guard, tip ipuçları, docstring ve güvenli hata yönetimi.",
      tags: ["python", "temel", "fonksiyon", "hata", "try", "except", "başlangıç"],
      lang: "python",
      code: `from __future__ import annotations
import logging

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")


def divide(a: float, b: float) -> float:
    """a / b hesaplar; sıfıra bölmede anlaşılır hata verir."""
    if b == 0:
        raise ValueError("Bölme işleminde bölen sıfır olamaz.")
    return a / b


def main() -> None:
    try:
        print(divide(10, 2))
    except ValueError as exc:
        logging.error("İşlem başarısız: %s", exc)
    finally:
        logging.info("Program bitti.")


if __name__ == "__main__":
    main()`,
    },
    {
      id: "py-file",
      cat: "python",
      title: "Dosya ve JSON okuma / yazma",
      desc: "Pathlib ile güvenli dosya işlemleri, JSON kaydetme ve yükleme.",
      tags: ["python", "dosya", "json", "kaydet", "oku", "pathlib"],
      lang: "python",
      code: `import json
from pathlib import Path

DATA = Path("veri.json")


def kaydet(veri: dict) -> None:
    gecici = DATA.with_suffix(".tmp")
    gecici.write_text(json.dumps(veri, ensure_ascii=False, indent=2), encoding="utf-8")
    gecici.replace(DATA)  # atomik yazma


def yukle(varsayilan: dict | None = None) -> dict:
    if not DATA.exists():
        return varsayilan or {}
    try:
        return json.loads(DATA.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return varsayilan or {}`,
    },
    {
      id: "py-requests",
      cat: "python",
      title: "HTTP isteği + yeniden deneme",
      desc: "requests ile timeout, hata yakalama ve üstel geri çekilme.",
      tags: ["python", "http", "api", "requests", "internet", "retry"],
      lang: "python",
      code: `import time
import requests

def get_json(url: str, deneme: int = 3, timeout: float = 10.0) -> dict:
    for i in range(deneme):
        try:
            r = requests.get(url, timeout=timeout)
            r.raise_for_status()
            return r.json()
        except requests.RequestException as exc:
            if i == deneme - 1:
                raise RuntimeError(f"İstek başarısız: {url}") from exc
            time.sleep(1.5 * (2 ** i))
    return {}`,
    },
    {
      id: "py-flask",
      cat: "python",
      title: "Flask ile minimal REST API",
      desc: "GET/POST uçları, JSON gövde doğrulama ve hata kodları.",
      tags: ["python", "flask", "api", "web", "sunucu", "rest"],
      lang: "python",
      code: `from flask import Flask, jsonify, request

app = Flask(__name__)
gorevler: list[dict] = []


@app.get("/gorevler")
def listele():
    return jsonify(gorevler)


@app.post("/gorevler")
def ekle():
    veri = request.get_json(silent=True) or {}
    baslik = str(veri.get("baslik", "")).strip()
    if not baslik:
        return jsonify(hata="baslik zorunlu"), 400
    gorev = {"id": len(gorevler) + 1, "baslik": baslik, "bitti": False}
    gorevler.append(gorev)
    return jsonify(gorev), 201


if __name__ == "__main__":
    app.run(debug=True)`,
    },
    {
      id: "py-fastapi",
      cat: "python",
      title: "FastAPI + Pydantic CRUD",
      desc: "Otomatik doğrulama, async uçlar ve OpenAPI dokümantasyonu.",
      tags: ["python", "fastapi", "api", "async", "pydantic", "rest"],
      lang: "python",
      code: `from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="Görev API")
DB: dict[int, "Gorev"] = {}
sayac = 0


class GorevGiris(BaseModel):
    baslik: str = Field(min_length=1, max_length=120)
    bitti: bool = False


class Gorev(GorevGiris):
    id: int


@app.get("/gorevler", response_model=list[Gorev])
async def listele():
    return list(DB.values())


@app.post("/gorevler", response_model=Gorev, status_code=201)
async def ekle(g: GorevGiris):
    global sayac
    sayac += 1
    kayit = Gorev(id=sayac, **g.model_dump())
    DB[sayac] = kayit
    return kayit


@app.delete("/gorevler/{gid}", status_code=204)
async def sil(gid: int):
    if gid not in DB:
        raise HTTPException(404, "Görev bulunamadı")
    del DB[gid]`,
    },
    {
      id: "py-class",
      cat: "python",
      title: "Dataclass, kalıtım ve property",
      desc: "Temiz veri modeli kurma; doğrulama ve okunabilir sınıf yapısı.",
      tags: ["python", "sınıf", "class", "oop", "dataclass", "kalıtım"],
      lang: "python",
      code: `from dataclasses import dataclass, field


@dataclass
class Karakter:
    ad: str
    can: int = 100
    envanter: list[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.can = max(0, min(100, self.can))

    @property
    def hayatta(self) -> bool:
        return self.can > 0

    def hasar_al(self, miktar: int) -> None:
        self.can = max(0, self.can - max(0, miktar))

    def iyiles(self, miktar: int) -> None:
        self.can = min(100, self.can + max(0, miktar))


@dataclass
class Buyucu(Karakter):
    mana: int = 50

    def buyu(self, hedef: Karakter) -> None:
        if self.mana >= 10:
            self.mana -= 10
            hedef.hasar_al(25)`,
    },
    {
      id: "py-pytest",
      cat: "python",
      title: "pytest ile birim testleri",
      desc: "Fixture, parametrik test ve hata beklentisi örnekleri.",
      tags: ["python", "test", "pytest", "birim", "kalite"],
      lang: "python",
      code: `import pytest
from hesap import divide


def test_normal_bolme():
    assert divide(10, 2) == 5


@pytest.mark.parametrize("a,b,beklenen", [(8, 2, 4), (9, 3, 3), (-4, 2, -2)])
def test_coklu_durum(a, b, beklenen):
    assert divide(a, b) == beklenen


def test_sifira_bolme():
    with pytest.raises(ValueError, match="sıfır"):
        divide(1, 0)`,
    },
    {
      id: "py-pandas",
      cat: "python",
      title: "Pandas ile CSV analizi",
      desc: "CSV oku, temizle, grupla ve özet tablo üret.",
      tags: ["python", "pandas", "csv", "veri", "analiz", "excel"],
      lang: "python",
      code: `import pandas as pd

df = pd.read_csv("satislar.csv")
df.columns = [c.strip().lower() for c in df.columns]
df["tarih"] = pd.to_datetime(df["tarih"], errors="coerce")
df = df.dropna(subset=["tarih", "tutar"])
df["tutar"] = pd.to_numeric(df["tutar"], errors="coerce").fillna(0)

ozet = (
    df.groupby(df["tarih"].dt.to_period("M"))
      .agg(adet=("tutar", "size"), ciro=("tutar", "sum"))
      .reset_index()
)
print(ozet.tail(12).to_string(index=False))
ozet.to_csv("aylik_ozet.csv", index=False)`,
    },
    {
      id: "py-pygame",
      cat: "python",
      title: "Pygame oyun döngüsü (zıplayan top)",
      desc: "Oyun döngüsü, yerçekimi, çarpışma, skor ve yeniden başlatma.",
      tags: ["python", "pygame", "oyun", "game", "top", "zıplama", "2d"],
      lang: "python",
      code: `import sys
import pygame

pygame.init()
W, H = 800, 600
ekran = pygame.display.set_mode((W, H))
pygame.display.set_caption("Zıplayan Top")
saat = pygame.time.Clock()
font = pygame.font.SysFont("arial", 28)

top = pygame.Rect(W // 2, H // 2, 40, 40)
hiz = pygame.Vector2(0, 0)
yercekimi = 0.8
zemin = H - 30
skor = 0
calisiyor = True

while calisiyor:
    for olay in pygame.event.get():
        if olay.type == pygame.QUIT:
            calisiyor = False
        elif olay.type == pygame.KEYDOWN:
            if olay.key == pygame.K_SPACE and top.bottom >= zemin:
                hiz.y = -16
                skor += 1
            elif olay.key == pygame.K_r:
                top.center = (W // 2, H // 2)
                hiz.update(0, 0)
                skor = 0

    hiz.y += yercekimi
    top.y += int(hiz.y)
    if top.bottom > zemin:
        top.bottom = zemin
        hiz.y = 0

    ekran.fill((18, 24, 40))
    pygame.draw.rect(ekran, (40, 52, 84), (0, zemin, W, 30))
    pygame.draw.circle(ekran, (94, 234, 212), top.center, top.width // 2)
    ekran.blit(font.render(f"Skor: {skor}  |  SPACE zıpla, R sıfırla", True, (230, 236, 247)), (20, 20))
    pygame.display.flip()
    saat.tick(60)

pygame.quit()
sys.exit()`,
    },
    {
      id: "py-async",
      cat: "python",
      title: "Async eşzamanlı istekler",
      desc: "asyncio.gather ile paralel iş, semaphore ile hız sınırı.",
      tags: ["python", "async", "asyncio", "paralel", "hız"],
      lang: "python",
      code: `import asyncio
import httpx

URLS = [f"https://api.github.com/users/{u}" for u in ("torvalds", "guido", "octocat")]
sinir = asyncio.Semaphore(5)


async def cek(client: httpx.AsyncClient, url: str) -> dict:
    async with sinir:
        r = await client.get(url, timeout=10)
        r.raise_for_status()
        return r.json()


async def main() -> None:
    async with httpx.AsyncClient() as client:
        sonuclar = await asyncio.gather(*(cek(client, u) for u in URLS))
        for veri in sonuclar:
            print(veri.get("login"), veri.get("public_repos"))


asyncio.run(main())`,
    },
    {
      id: "py-cli",
      cat: "python",
      title: "argparse ile komut satırı aracı",
      desc: "Alt komutlar, doğrulama ve --help çıktısı.",
      tags: ["python", "cli", "terminal", "argparse", "komut"],
      lang: "python",
      code: `import argparse
import sys


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="arac", description="Örnek CLI")
    alt = p.add_subparsers(dest="komut", required=True)

    ekle = alt.add_parser("ekle", help="Yeni kayıt ekle")
    ekle.add_argument("ad", help="Kayıt adı")

    alt.add_parser("liste", help="Kayıtları listele")
    args = p.parse_args(argv)

    if args.komut == "ekle":
        print(f"Eklendi: {args.ad}")
    else:
        print("Kayıt yok.")
    return 0


if __name__ == "__main__":
    sys.exit(main())`,
    },
    {
      id: "py-sqlite",
      cat: "python",
      title: "SQLite CRUD (parametreli sorgu)",
      desc: "Enjeksiyona kapalı sorgular, context manager ve tablo kurulumu.",
      tags: ["python", "sqlite", "veritabanı", "db", "sql", "crud"],
      lang: "python",
      code: `import sqlite3

with sqlite3.connect("app.db") as con:
    con.row_factory = sqlite3.Row
    con.execute("""CREATE TABLE IF NOT EXISTS gorev (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        baslik TEXT NOT NULL,
        bitti INTEGER NOT NULL DEFAULT 0
    )""")

    con.execute("INSERT INTO gorev (baslik) VALUES (?)", ("Kitap oku",))
    con.commit()

    for satir in con.execute("SELECT * FROM gorev ORDER BY id DESC"):
        print(satir["id"], satir["baslik"], bool(satir["bitti"]))`,
    },
    {
      id: "py-thread",
      cat: "python",
      title: "ThreadPool ile paralel iş",
      desc: "G/Ç bekleyen işleri sınırlı sayıda iş parçacığıyla hızlandır.",
      tags: ["python", "thread", "paralel", "performans"],
      lang: "python",
      code: `from concurrent.futures import ThreadPoolExecutor, as_completed


def isle(sayi: int) -> int:
    return sayi * sayi


def main() -> None:
    with ThreadPoolExecutor(max_workers=4) as havuz:
        gelecekler = {havuz.submit(isle, i): i for i in range(10)}
        for f in as_completed(gelecekler):
            print(gelecekler[f], "->", f.result())


if __name__ == "__main__":
    main()`,
    },

    /* ---------------------------- UNITY ---------------------------- */
    {
      id: "unity-move",
      cat: "unity",
      title: "Unity 3D karakter: WASD + zıplama + kamera",
      desc: "CharacterController ile yerçekimi, zıplama ve fare bakışı.",
      tags: ["unity", "c#", "hareket", "wasd", "zıplama", "karakter", "fps"],
      lang: "csharp",
      code: `using UnityEngine;

[RequireComponent(typeof(CharacterController))]
public class OyuncuHareket : MonoBehaviour
{
    [Header("Ayarlar")]
    public float hiz = 6f;
    public float ziplamaGucu = 7f;
    public float yerCekimi = -20f;
    public float bakisHizi = 2.5f;
    public Transform kamera;

    private CharacterController cc;
    private float dikeyHiz;
    private float xRotation;

    void Awake() => cc = GetComponent<CharacterController>();

    void Update()
    {
        float x = Input.GetAxis("Horizontal");
        float z = Input.GetAxis("Vertical");

        Vector3 yon = transform.right * x + transform.forward * z;
        cc.Move(yon.normalized * hiz * Time.deltaTime);

        if (cc.isGrounded && dikeyHiz < 0f) dikeyHiz = -2f;
        if (Input.GetButtonDown("Jump") && cc.isGrounded) dikeyHiz = ziplamaGucu;
        dikeyHiz += yerCekimi * Time.deltaTime;
        cc.Move(Vector3.up * dikeyHiz * Time.deltaTime);

        float fareX = Input.GetAxis("Mouse X") * bakisHizi;
        float fareY = Input.GetAxis("Mouse Y") * bakisHizi;
        transform.Rotate(Vector3.up * fareX);
        xRotation = Mathf.Clamp(xRotation - fareY, -80f, 80f);
        if (kamera) kamera.localRotation = Quaternion.Euler(xRotation, 0f, 0f);
    }
}`,
    },
    {
      id: "unity-rigidbody",
      cat: "unity",
      title: "Unity Rigidbody zıplama + zemin kontrolü",
      desc: "Fizik tabanlı hareket; Raycast ile zeminde olma tespiti.",
      tags: ["unity", "rigidbody", "zıplama", "fizik", "raycast"],
      lang: "csharp",
      code: `using UnityEngine;

[RequireComponent(typeof(Rigidbody))]
public class FizikHareket : MonoBehaviour
{
    public float hiz = 8f;
    public float ziplamaGucu = 7f;
    public float zeminMesafesi = 0.6f;
    public LayerMask zeminKatmani = ~0;

    private Rigidbody rb;

    void Awake() => rb = GetComponent<Rigidbody>();

    void FixedUpdate()
    {
        float x = Input.GetAxisRaw("Horizontal");
        float z = Input.GetAxisRaw("Vertical");
        Vector3 yon = new Vector3(x, 0f, z).normalized;

        Vector3 hizVektoru = yon * hiz;
        hizVektoru.y = rb.linearVelocity.y; // Unity 6: linearVelocity
        rb.linearVelocity = hizVektoru;

        if (Input.GetButton("Jump") && ZemindeMi())
            rb.linearVelocity = new Vector3(hizVektoru.x, ziplamaGucu, hizVektoru.z);
    }

    bool ZemindeMi() =>
        Physics.Raycast(transform.position, Vector3.down, zeminMesafesi, zeminKatmani);
}`,
    },
    {
      id: "unity-camera",
      cat: "unity",
      title: "Yumuşak takip kamerası",
      desc: "LateUpdate + SmoothDamp ile titremesiz üçüncü şahıs kamera.",
      tags: ["unity", "kamera", "camera", "takip", "follow"],
      lang: "csharp",
      code: `using UnityEngine;

public class KameraTakip : MonoBehaviour
{
    public Transform hedef;
    public Vector3 ofset = new Vector3(0f, 3.2f, -6f);
    public float yumusama = 0.18f;
    public float bakisYuksekligi = 1.4f;

    private Vector3 hiz;

    void LateUpdate()
    {
        if (!hedef) return;

        Vector3 istenen = hedef.TransformPoint(ofset);
        transform.position = Vector3.SmoothDamp(transform.position, istenen, ref hiz, yumusama);
        transform.LookAt(hedef.position + Vector3.up * bakisYuksekligi);
    }
}`,
    },
    {
      id: "unity-ui",
      cat: "unity",
      title: "Unity UI: buton, skor ve sahne geçişi",
      desc: "TextMeshPro güncelleme, buton dinleme ve sahne yükleme.",
      tags: ["unity", "ui", "buton", "skor", "sahne", "scenemanager", "tmp"],
      lang: "csharp",
      code: `using UnityEngine;
using UnityEngine.SceneManagement;
using TMPro;

public class OyunUI : MonoBehaviour
{
    public TMP_Text skorYazisi;
    public GameObject oyunSonuPaneli;

    private int skor;

    void Start()
    {
        if (oyunSonuPaneli) oyunSonuPaneli.SetActive(false);
        SkorGuncelle();
    }

    public void SkorEkle(int miktar = 1)
    {
        skor += miktar;
        SkorGuncelle();
    }

    void SkorGuncelle()
    {
        if (skorYazisi) skorYazisi.text = $"Skor: {skor}";
    }

    public void OyunBitti()
    {
        if (oyunSonuPaneli) oyunSonuPaneli.SetActive(true);
        Time.timeScale = 0f;
    }

    public void YenidenBaslat()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
    }

    public void AnaMenuyeDon() => SceneManager.LoadScene("AnaMenu");
}`,
    },
    {
      id: "unity-save",
      cat: "unity",
      title: "Unity kayıt / yükleme (JSON)",
      desc: "Kalıcı veri yolu, JsonUtility ve güvenli kayıt.",
      tags: ["unity", "kayıt", "save", "load", "json", "playerprefs"],
      lang: "csharp",
      code: `using System;
using System.IO;
using UnityEngine;

[Serializable]
public class OyunVerisi
{
    public int skor;
    public int bolum = 1;
    public float sesSeviyesi = 0.8f;
}

public static class KayitSistemi
{
    static string Yol => Path.Combine(Application.persistentDataPath, "oyun.json");

    public static void Kaydet(OyunVerisi veri)
    {
        try
        {
            string gecici = Yol + ".tmp";
            File.WriteAllText(gecici, JsonUtility.ToJson(veri, true));
            if (File.Exists(Yol)) File.Delete(Yol);
            File.Move(gecici, Yol);
            Debug.Log("Kayıt tamam: " + Yol);
        }
        catch (Exception e)
        {
            Debug.LogError("Kayıt hatası: " + e.Message);
        }
    }

    public static OyunVerisi Yukle()
    {
        try
        {
            if (!File.Exists(Yol)) return new OyunVerisi();
            return JsonUtility.FromJson<OyunVerisi>(File.ReadAllText(Yol)) ?? new OyunVerisi();
        }
        catch (Exception e)
        {
            Debug.LogWarning("Kayıt okunamadı: " + e.Message);
            return new OyunVerisi();
        }
    }
}`,
    },
    {
      id: "unity-singleton",
      cat: "unity",
      title: "Kalıcı Singleton (GameManager)",
      desc: "Sahne geçişinde yok olmayan, tek örnekli yönetici.",
      tags: ["unity", "singleton", "manager", "sahne", "dontdestroyonload"],
      lang: "csharp",
      code: `using UnityEngine;

public class OyunYoneticisi : MonoBehaviour
{
    public static OyunYoneticisi Instance { get; private set; }

    public int toplamSkor { get; private set; }

    void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(gameObject);
            return;
        }
        Instance = this;
        DontDestroyOnLoad(gameObject);
    }

    public void SkorEkle(int miktar)
    {
        toplamSkor = Mathf.Max(0, toplamSkor + miktar);
    }
}`,
    },
    {
      id: "unity-scriptableobject",
      cat: "unity",
      title: "ScriptableObject eşya tanımı + envanter",
      desc: "Veriyi koddan ayır; Inspector'dan eşya oluştur.",
      tags: ["unity", "scriptableobject", "envanter", "inventory", "item", "veri"],
      lang: "csharp",
      code: `using System.Collections.Generic;
using UnityEngine;

[CreateAssetMenu(menuName = "Oyun/Eşya", fileName = "YeniEsya")]
public class Esya : ScriptableObject
{
    public string esyaAdi;
    public Sprite ikon;
    public int deger = 10;
    [TextArea] public string aciklama;
}

public class Envanter : MonoBehaviour
{
    public List<Esya> esyalar = new();

    public void Ekle(Esya esya)
    {
        if (esya != null) esyalar.Add(esya);
    }

    public int ToplamDeger()
    {
        int toplam = 0;
        foreach (var e in esyalar) toplam += e.deger;
        return toplam;
    }
}`,
    },
    {
      id: "unity-coroutine",
      cat: "unity",
      title: "Korutin ile zamanlayıcı ve spawn",
      desc: "Bekleme, tekrar üretme ve güvenli durdurma.",
      tags: ["unity", "coroutine", "zamanlayıcı", "spawn", "timer"],
      lang: "csharp",
      code: `using System.Collections;
using UnityEngine;

public class DusmanUretici : MonoBehaviour
{
    public GameObject dusmanPrefab;
    public Transform[] noktalar;
    public float aralik = 2f;
    public int maksimum = 12;

    private int aktif;
    private Coroutine dongu;

    void OnEnable() => dongu = StartCoroutine(Uret());
    void OnDisable() { if (dongu != null) StopCoroutine(dongu); }

    IEnumerator Uret()
    {
        var bekle = new WaitForSeconds(aralik);
        while (enabled)
        {
            if (aktif < maksimum && noktalar.Length > 0)
            {
                var nokta = noktalar[Random.Range(0, noktalar.Length)];
                Instantiate(dusmanPrefab, nokta.position, Quaternion.identity);
                aktif++;
            }
            yield return bekle;
        }
    }

    public void DusmanOldu() => aktif = Mathf.Max(0, aktif - 1);
}`,
    },
    {
      id: "unity-audio",
      cat: "unity",
      title: "Unity ses: efekt ve müzik",
      desc: "AudioSource, tek seferlik çalma ve ses seviyesi kaydı.",
      tags: ["unity", "ses", "audio", "müzik", "efekt", "sound"],
      lang: "csharp",
      code: `using UnityEngine;

public class SesYoneticisi : MonoBehaviour
{
    public static SesYoneticisi Instance;
    public AudioSource muzikKaynagi;
    public AudioSource efektKaynagi;
    [Range(0f, 1f)] public float ses = 0.8f;

    void Awake()
    {
        Instance = this;
        if (!muzikKaynagi) muzikKaynagi = gameObject.AddComponent<AudioSource>();
        if (!efektKaynagi) efektKaynagi = gameObject.AddComponent<AudioSource>();
        muzikKaynagi.loop = true;
    }

    public void MuzikCal(AudioClip klip)
    {
        if (!klip || muzikKaynagi.clip == klip) return;
        muzikKaynagi.clip = klip;
        muzikKaynagi.volume = ses * 0.6f;
        muzikKaynagi.Play();
    }

    public void EfektCal(AudioClip klip, float olcek = 1f)
    {
        if (klip) efektKaynagi.PlayOneShot(klip, ses * olcek);
    }

    public void SesAyarla(float yeni)
    {
        ses = Mathf.Clamp01(yeni);
        muzikKaynagi.volume = ses * 0.6f;
        PlayerPrefs.SetFloat("ses", ses);
    }
}`,
    },
    {
      id: "unity-enemy-ai",
      cat: "unity",
      title: "Basit düşman yapay zekâsı (durum makinesi)",
      desc: "Idle / Chase / Attack durumları, mesafe kontrolü ve NavMesh.",
      tags: ["unity", "ai", "düşman", "enemy", "fsm", "navmesh"],
      lang: "csharp",
      code: `using UnityEngine;
using UnityEngine.AI;

public enum DusmanDurum { Bekle, Takip, Saldir }

[RequireComponent(typeof(NavMeshAgent))]
public class DusmanAI : MonoBehaviour
{
    public Transform hedef;
    public float takipMesafesi = 8f;
    public float saldiriMesafesi = 1.8f;
    public float saldiriBekleme = 1.2f;

    private NavMeshAgent ajan;
    private DusmanDurum durum = DusmanDurum.Bekle;
    private float sonSaldiri;

    void Awake() => ajan = GetComponent<NavMeshAgent>();

    void Update()
    {
        if (!hedef) return;
        float mesafe = Vector3.Distance(transform.position, hedef.position);

        switch (durum)
        {
            case DusmanDurum.Bekle:
                if (mesafe <= takipMesafesi) durum = DusmanDurum.Takip;
                break;

            case DusmanDurum.Takip:
                ajan.SetDestination(hedef.position);
                if (mesafe <= saldiriMesafesi) durum = DusmanDurum.Saldir;
                else if (mesafe > takipMesafesi * 1.3f) durum = DusmanDurum.Bekle;
                break;

            case DusmanDurum.Saldir:
                ajan.ResetPath();
                if (Time.time - sonSaldiri >= saldiriBekleme)
                {
                    sonSaldiri = Time.time;
                    var can = hedef.GetComponent<OyuncuCan>();
                    if (can) can.HasarAl(10);
                }
                if (mesafe > saldiriMesafesi * 1.4f) durum = DusmanDurum.Takip;
                break;
        }
    }
}`,
    },
    {
      id: "unity-objectpool",
      cat: "unity",
      title: "Nesne havuzu (Object Pool)",
      desc: "Instantiate/Destroy yerine geri dönüşüm; mobilde performans.",
      tags: ["unity", "performans", "pool", "objectpool", "mobil"],
      lang: "csharp",
      code: `using System.Collections.Generic;
using UnityEngine;

public class NesneHavuzu : MonoBehaviour
{
    public GameObject prefab;
    public int baslangic = 10;
    private readonly Queue<GameObject> havuz = new();

    void Awake()
    {
        for (int i = 0; i < baslangic; i++)
        {
            var o = Instantiate(prefab, transform);
            o.SetActive(false);
            havuz.Enqueue(o);
        }
    }

    public GameObject Al(Vector3 konum, Quaternion rotasyon)
    {
        if (havuz.Count == 0)
        {
            var yeni = Instantiate(prefab, transform);
            yeni.SetActive(false);
            havuz.Enqueue(yeni);
        }
        var obj = havuz.Dequeue();
        obj.transform.SetPositionAndRotation(konum, rotasyon);
        obj.SetActive(true);
        return obj;
    }

    public void Birak(GameObject obj)
    {
        obj.SetActive(false);
        havuz.Enqueue(obj);
    }
}`,
    },
    {
      id: "unity-mobile",
      cat: "unity",
      title: "Unity mobil dokunmatik kontrol",
      desc: "Sanal joystick olmadan ekran sürükleme ve butonlarla hareket.",
      tags: ["unity", "mobil", "dokunma", "touch", "joystick", "android", "ios"],
      lang: "csharp",
      code: `using UnityEngine;

public class MobilHareket : MonoBehaviour
{
    public float hiz = 5f;
    public float dokunmaHassasiyeti = 0.01f;
    private CharacterController cc;
    private Vector3 hareket;

    void Awake() => cc = GetComponent<CharacterController>();

    void Update()
    {
        if (Input.touchCount > 0)
        {
            Touch t = Input.GetTouch(0);
            if (t.phase == TouchPhase.Moved)
            {
                // Yatay sürükleme: sağa/sola, dikey: ileri/geri
                hareket.x = t.deltaPosition.x * dokunmaHassasiyeti * 60f;
                hareket.z = t.deltaPosition.y * dokunmaHassasiyeti * 60f;
            }
            else if (t.phase == TouchPhase.Ended)
            {
                hareket = Vector3.zero;
            }
        }
        else
        {
            hareket.x = Input.GetAxis("Horizontal");
            hareket.z = Input.GetAxis("Vertical");
        }

        Vector3 yon = (transform.right * hareket.x + transform.forward * hareket.z);
        cc.Move(yon.normalized * hiz * Time.deltaTime);
    }
}`,
    },
    {
      id: "unity-inputsystem",
      cat: "unity",
      title: "Yeni Input System ile hareket",
      desc: "InputActionAsset kullanmadan doğrudan klavye/gamepad okuma.",
      tags: ["unity", "inputsystem", "girdi", "gamepad", "klavye"],
      lang: "csharp",
      code: `using UnityEngine;
using UnityEngine.InputSystem;

[RequireComponent(typeof(CharacterController))]
public class InputSystemHareket : MonoBehaviour
{
    public float hiz = 6f;
    private CharacterController cc;
    private Vector2 girdi;
    private float dikey;

    void Awake() => cc = GetComponent<CharacterController>();

    public void OnMove(InputAction.CallbackContext ctx) => girdi = ctx.ReadValue<Vector2>();
    public void OnJump(InputAction.CallbackContext ctx)
    {
        if (ctx.performed && cc.isGrounded) dikey = 7f;
    }

    void Update()
    {
        dikey += -20f * Time.deltaTime;
        Vector3 yon = transform.right * girdi.x + transform.forward * girdi.y;
        cc.Move((yon * hiz + Vector3.up * dikey) * Time.deltaTime);
    }
}`,
    },

    /* ---------------------------- GODOT ---------------------------- */
    {
      id: "godot-player",
      cat: "godot",
      title: "Godot 4 karakter hareketi (GDScript)",
      desc: "CharacterBody2D, yerçekimi, zıplama ve animasyon bağlantısı.",
      tags: ["godot", "gdscript", "hareket", "2d", "zıplama"],
      lang: "gdscript",
      code: `extends CharacterBody2D

@export var hiz := 220.0
@export var ziplama_gucu := -420.0
@export var yer_cekimi := 980.0

@onready var animasyon: AnimatedSprite2D = $AnimatedSprite2D

func _physics_process(delta: float) -> void:
    if not is_on_floor():
        velocity.y += yer_cekimi * delta

    var yon := Input.get_axis("ui_left", "ui_right")
    if yon != 0.0:
        velocity.x = yon * hiz
        animasyon.flip_h = yon < 0.0
        animasyon.play("yuru")
    else:
        velocity.x = move_toward(velocity.x, 0.0, hiz)

    if Input.is_action_just_pressed("ui_accept") and is_on_floor():
        velocity.y = ziplama_gucu

    move_and_slide()`,
    },
    {
      id: "godot-signal",
      cat: "godot",
      title: "Godot sinyal ve sahne geçişi",
      desc: "Sinyal tanımlama, bağlama ve ChangeSceneToFile.",
      tags: ["godot", "signal", "sinyal", "sahne", "gdscript"],
      lang: "gdscript",
      code: `extends Node

signal skor_degisti(yeni_skor: int)

var skor := 0

func skor_ekle(miktar: int) -> void:
    skor = maxi(0, skor + miktar)
    skor_degisti.emit(skor)

func _ready() -> void:
    skor_degisti.connect(_skoru_yaz)
    $Buton.pressed.connect(_oyunu_baslat)

func _skoru_yaz(yeni: int) -> void:
    $SkorYazisi.text = "Skor: %d" % yeni

func _oyunu_baslat() -> void:
    get_tree().change_scene_to_file("res://sahneler/oyun.tscn")`,
    },

    /* ---------------------------- WEB ---------------------------- */
    {
      id: "web-html",
      cat: "web",
      title: "Mobil uyumlu HTML sayfa iskeleti",
      desc: "Semantik yapı, meta viewport, erişilebilirlik ve modern CSS.",
      tags: ["web", "html", "css", "mobil", "sayfa", "site"],
      lang: "html",
      code: `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sayfam</title>
  <style>
    :root { --bg:#0b1020; --text:#e7ecf7; --accent:#5eead4; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100dvh; display: grid; place-items: center;
      font-family: system-ui, sans-serif; background: var(--bg); color: var(--text);
      padding: 24px;
    }
    .kart {
      width: min(560px, 100%); background: #121a2e; border: 1px solid #223055;
      border-radius: 18px; padding: 28px;
    }
    button {
      width: 100%; padding: 13px; border: 0; border-radius: 11px;
      background: var(--accent); color: #04211d; font-weight: 700; font-size: 1rem;
    }
    button:active { transform: scale(.98); }
  </style>
</head>
<body>
  <main class="kart">
    <h1>Merhaba 👋</h1>
    <p>Telefonda da güzel görünen bir sayfa.</p>
    <button id="btn">Tıkla</button>
    <p id="out" aria-live="polite"></p>
  </main>
  <script>
    document.getElementById('btn').onclick = () => {
      document.getElementById('out').textContent = 'Butona tıklandı •';
    };
  </script>
</body>
</html>`,
    },
    {
      id: "web-fetch",
      cat: "web",
      title: "fetch: yükleme, hata ve iptal",
      desc: "AbortController, zaman aşımı ve kullanıcıya durum bildirme.",
      tags: ["web", "javascript", "fetch", "api", "async", "hata"],
      lang: "javascript",
      code: `async function veriCek(url, { timeout = 10000, signal } = {}) {
  const kontrol = new AbortController();
  const zamanlayici = setTimeout(() => kontrol.abort(), timeout);
  signal?.addEventListener("abort", () => kontrol.abort());

  try {
    const yanit = await fetch(url, { signal: kontrol.signal });
    if (!yanit.ok) throw new Error("HTTP " + yanit.status);
    return await yanit.json();
  } catch (hata) {
    if (hata.name === "AbortError") throw new Error("İstek zaman aşımına uğradı");
    throw hata;
  } finally {
    clearTimeout(zamanlayici);
  }
}

// Kullanım
veriCek("/api/veri")
  .then((veri) => console.log(veri))
  .catch((hata) => console.error("Hata:", hata.message));`,
    },
    {
      id: "web-localstorage",
      cat: "web",
      title: "localStorage ile kalıcı veri",
      desc: "JSON kaydetme, bozuk veriye dayanıklı okuma ve sürümleme.",
      tags: ["web", "javascript", "localstorage", "kaydet", "veri"],
      lang: "javascript",
      code: `const Anahtar = "uygulama.v1";

export function kaydet(veri) {
  try {
    localStorage.setItem(Anahtar, JSON.stringify(veri));
    return true;
  } catch (e) {
    console.warn("Kayıt başarısız (dolu veya gizli mod):", e);
    return false;
  }
}

export function yukle(varsayilan = {}) {
  try {
    const ham = localStorage.getItem(Anahtar);
    return ham ? { ...varsayilan, ...JSON.parse(ham) } : varsayilan;
  } catch {
    return varsayilan;
  }
}`,
    },
    {
      id: "web-canvas-game",
      cat: "web",
      title: "Canvas 2D oyun döngüsü",
      desc: "requestAnimationFrame, klavye, çarpışma ve skor.",
      tags: ["web", "canvas", "oyun", "javascript", "2d", "game"],
      lang: "javascript",
      code: `const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
canvas.width = 480; canvas.height = 640;

const oyuncu = { x: 220, y: 560, w: 40, h: 20, hiz: 6 };
const toplar = [];
const tuslar = new Set();
let skor = 0, son = performance.now(), uret = 0, bitti = false;

addEventListener("keydown", e => tuslar.add(e.key));
addEventListener("keyup", e => tuslar.delete(e.key));

function dongu(simdi) {
  const dt = Math.min(32, simdi - son) / 16.67; son = simdi;
  if (tuslar.has("ArrowLeft")) oyuncu.x -= oyuncu.hiz * dt;
  if (tuslar.has("ArrowRight")) oyuncu.x += oyuncu.hiz * dt;
  oyuncu.x = Math.max(0, Math.min(canvas.width - oyuncu.w, oyuncu.x));

  uret += dt;
  if (uret > 45) { uret = 0; toplar.push({ x: Math.random() * 440, y: -20, r: 12, hiz: 2.4 }); }

  for (const t of toplar) t.y += t.hiz * dt;
  for (let i = toplar.length - 1; i >= 0; i--) {
    const t = toplar[i];
    const carpisti = t.y + t.r > oyuncu.y && t.x > oyuncu.x && t.x < oyuncu.x + oyuncu.w;
    if (carpisti) { toplar.splice(i, 1); skor++; }
    else if (t.y > canvas.height + 20) { toplar.splice(i, 1); bitti = true; }
  }

  ctx.fillStyle = "#0b1020"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#5eead4";
  for (const t of toplar) { ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#818cf8"; ctx.fillRect(oyuncu.x, oyuncu.y, oyuncu.w, oyuncu.h);
  ctx.fillStyle = "#e7ecf7"; ctx.font = "20px system-ui";
  ctx.fillText("Skor: " + skor, 16, 30);
  if (bitti) { ctx.fillText("Oyun bitti! Yenile.", 150, 320); return; }
  requestAnimationFrame(dongu);
}
requestAnimationFrame(dongu);`,
    },
    {
      id: "web-pwa",
      cat: "web",
      title: "Telefona kurulabilir PWA",
      desc: "manifest + service worker ile ana ekrana ekleme ve çevrimdışı.",
      tags: ["web", "pwa", "mobil", "serviceworker", "kurulum", "offline"],
      lang: "javascript",
      code: `// manifest.webmanifest
{
  "name": "Uygulamam",
  "short_name": "Uygulama",
  "start_url": "./",
  "display": "standalone",
  "background_color": "#0b1020",
  "theme_color": "#0b1020",
  "icons": [
    { "src": "icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}

// app.js — service worker kaydı
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}

// sw.js — basit önbellek
const AD = "uygulama-v1";
const DOSYALAR = ["./", "./index.html", "./styles.css", "./app.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(AD).then((c) => c.addAll(DOSYALAR)));
  self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then((c) => c || fetch(e.request))
  );
});`,
    },

    /* ---------------------------- REACT / MOBİL ---------------------------- */
    {
      id: "react-component",
      cat: "react",
      title: "React bileşeni: hook + fetch + liste",
      desc: "Yükleme/hata durumu, useEffect temizliği ve anahtar kullanımı.",
      tags: ["react", "javascript", "bileşen", "hook", "fetch", "liste"],
      lang: "jsx",
      code: `import { useEffect, useState } from "react";

export default function GorevListesi() {
  const [gorevler, setGorevler] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");

  useEffect(() => {
    const kontrol = new AbortController();
    fetch("/api/gorevler", { signal: kontrol.signal })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(setGorevler)
      .catch((e) => { if (e.name !== "AbortError") setHata(e.message); })
      .finally(() => setYukleniyor(false));
    return () => kontrol.abort();
  }, []);

  if (yukleniyor) return <p>Yükleniyor…</p>;
  if (hata) return <p role="alert">Hata: {hata}</p>;

  return (
    <ul>
      {gorevler.map((g) => (
        <li key={g.id}>{g.baslik}</li>
      ))}
    </ul>
  );
}`,
    },
    {
      id: "react-native-screen",
      cat: "react",
      title: "React Native ekran: FlatList + durumlar",
      desc: "Mobil liste, çekmece yenileme ve boş durum.",
      tags: ["react", "react native", "mobil", "flatlist", "android", "ios"],
      lang: "jsx",
      code: `import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";

export default function GorevlerEkrani() {
  const [veri, setVeri] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = async () => {
    try {
      const r = await fetch("https://ornek.com/api/gorevler");
      setVeri(await r.json());
    } finally {
      setYukleniyor(false);
    }
  };

  useEffect(() => { yukle(); }, []);

  if (yukleniyor) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <FlatList
      data={veri}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <View style={s.kart}><Text style={s.baslik}>{item.baslik}</Text></View>
      )}
      refreshControl={<RefreshControl refreshing={false} onRefresh={yukle} />}
      ListEmptyComponent={<Text style={s.bos}>Henüz görev yok.</Text>}
    />
  );
}

const s = StyleSheet.create({
  kart: { padding: 16, borderBottomWidth: 1, borderBottomColor: "#223055" },
  baslik: { fontSize: 16, color: "#e7ecf7" },
  bos: { textAlign: "center", marginTop: 40, color: "#94a3c4" },
});`,
    },
    {
      id: "flutter-widget",
      cat: "react",
      title: "Flutter: durum yönetimli liste",
      desc: "StatefulWidget, FutureBuilder ve hata yakalama.",
      tags: ["flutter", "dart", "mobil", "android", "ios", "widget"],
      lang: "dart",
      code: `import 'package:flutter/material.dart';
import 'dart:convert';
import 'package:http/http.dart' as http;

void main() => runApp(const MaterialApp(home: GorevlerSayfasi()));

class GorevlerSayfasi extends StatefulWidget {
  const GorevlerSayfasi({super.key});
  @override
  State<GorevlerSayfasi> createState() => _GorevlerSayfasiState();
}

class _GorevlerSayfasiState extends State<GorevlerSayfasi> {
  late Future<List<dynamic>> _gelecek;

  @override
  void initState() {
    super.initState();
    _gelecek = _yukle();
  }

  Future<List<dynamic>> _yukle() async {
    final yanit = await http.get(Uri.parse('https://ornek.com/api/gorevler'));
    if (yanit.statusCode != 200) throw Exception('HTTP \${yanit.statusCode}');
    return jsonDecode(yanit.body) as List<dynamic>;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Görevler')),
      body: FutureBuilder<List<dynamic>>(
        future: _gelecek,
        builder: (context, snap) {
          if (snap.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) return Center(child: Text('Hata: \${snap.error}'));
          return ListView.builder(
            itemCount: snap.data!.length,
            itemBuilder: (_, i) => ListTile(title: Text('\${snap.data![i]['baslik']}')),
          );
        },
      ),
    );
  }
}`,
    },

    /* ---------------------------- .NET / C# ---------------------------- */
    {
      id: "dotnet-console",
      cat: "dotnet",
      title: "C# konsol uygulaması iskeleti",
      desc: "Async main, argüman, hata yönetimi ve kültür ayarı.",
      tags: ["c#", "dotnet", "konsol", "console", "başlangıç"],
      lang: "csharp",
      code: `using System;
using System.Globalization;
using System.Threading.Tasks;

internal static class Program
{
    private static async Task<int> Main(string[] args)
    {
        CultureInfo.CurrentCulture = CultureInfo.InvariantCulture;
        try
        {
            Console.WriteLine("Merhaba! Argüman sayısı: " + args.Length);
            await Task.Delay(100);
            return 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("Hata: " + ex.Message);
            return 1;
        }
    }
}`,
    },
    {
      id: "dotnet-api",
      cat: "dotnet",
      title: "ASP.NET Core minimal API",
      desc: "MapGet/MapPost, doğrulama ve DI ile temiz başlangıç.",
      tags: ["c#", "aspnet", "api", "web", "dotnet", "rest"],
      lang: "csharp",
      code: `var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

var gorevler = new List<Gorev>();
int sayac = 0;

app.MapGet("/gorevler", () => Results.Ok(gorevler));

app.MapPost("/gorevler", (GorevGiris giris) =>
{
    if (string.IsNullOrWhiteSpace(giris.Baslik))
        return Results.BadRequest(new { hata = "baslik zorunlu" });

    var gorev = new Gorev(++sayac, giris.Baslik, false);
    gorevler.Add(gorev);
    return Results.Created($"/gorevler/{gorev.Id}", gorev);
});

app.Run();

record GorevGiris(string Baslik);
record Gorev(int Id, string Baslik, bool Bitti);`,
    },

    /* ---------------------------- C++ ---------------------------- */
    {
      id: "cpp-class",
      cat: "cpp",
      title: "Modern C++ sınıf ve RAII",
      desc: "Constructor, const doğruluk, unique_ptr ve istisna güvenliği.",
      tags: ["c++", "cpp", "sınıf", "raii", "oop", "bellek"],
      lang: "cpp",
      code: `#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

class Karakter {
public:
    explicit Karakter(std::string ad, int can = 100)
        : ad_(std::move(ad)), can_(can) {
        if (can_ < 0) throw std::invalid_argument("can negatif olamaz");
    }

    void hasarAl(int miktar) {
        can_ = std::max(0, can_ - std::max(0, miktar));
    }

    [[nodiscard]] bool hayatta() const noexcept { return can_ > 0; }
    [[nodiscard]] const std::string& ad() const noexcept { return ad_; }
    [[nodiscard]] int can() const noexcept { return can_; }

private:
    std::string ad_;
    int can_;
};

int main() {
    std::vector<std::unique_ptr<Karakter>> oyuncular;
    oyuncular.push_back(std::make_unique<Karakter>("Ada"));
    oyuncular.front()->hasarAl(30);

    for (const auto& k : oyuncular)
        std::cout << k->ad() << " can: " << k->can() << '\\n';
    return 0;
}`,
    },

    /* ---------------------------- JAVA ---------------------------- */
    {
      id: "java-class",
      cat: "java",
      title: "Java sınıf + main iskeleti",
      desc: "Kapsülleme, record ve try-with-resources mantığı.",
      tags: ["java", "sınıf", "oop", "main", "konsol"],
      lang: "java",
      code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    record Gorev(int id, String baslik, boolean bitti) {}

    static class GorevDeposu {
        private final List<Gorev> gorevler = new ArrayList<>();
        private int sayac = 0;

        Gorev ekle(String baslik) {
            if (baslik == null || baslik.isBlank())
                throw new IllegalArgumentException("baslik zorunlu");
            var g = new Gorev(++sayac, baslik, false);
            gorevler.add(g);
            return g;
        }

        List<Gorev> hepsi() {
            return List.copyOf(gorevler);
        }
    }

    public static void main(String[] args) {
        var depo = new GorevDeposu();
        depo.ekle("Java öğren");
        depo.hepsi().forEach(System.out::println);
    }
}`,
    },

    /* ---------------------------- SQL ---------------------------- */
    {
      id: "sql-join",
      cat: "sql",
      title: "SQL JOIN + GROUP BY özeti",
      desc: "Müşteri ve sipariş tablolarını birleştirip ciro hesaplama.",
      tags: ["sql", "join", "group by", "veritabanı", "sorgu", "ciro"],
      lang: "sql",
      code: `SELECT
    m.id,
    m.ad,
    COUNT(s.id)            AS siparis_sayisi,
    COALESCE(SUM(s.tutar), 0) AS toplam_ciro
FROM musteriler m
LEFT JOIN siparisler s
       ON s.musteri_id = m.id
      AND s.durum = 'tamamlandi'
GROUP BY m.id, m.ad
HAVING COALESCE(SUM(s.tutar), 0) > 0
ORDER BY toplam_ciro DESC
LIMIT 20;`,
    },
    {
      id: "sql-schema",
      cat: "sql",
      title: "SQL tablo kurulumu (indeks + kısıt)",
      desc: "Foreign key, CHECK, created_at ve performans indeksi.",
      tags: ["sql", "tablo", "şema", "create", "indeks", "kısıt"],
      lang: "sql",
      code: `CREATE TABLE IF NOT EXISTS kullanici (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    eposta      TEXT NOT NULL UNIQUE,
    ad          TEXT NOT NULL,
    sifre_hash  TEXT NOT NULL,
    aktif       INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)),
    olusturma   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS gorev (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    kullanici_id INTEGER NOT NULL REFERENCES kullanici(id) ON DELETE CASCADE,
    baslik       TEXT NOT NULL,
    bitti        INTEGER NOT NULL DEFAULT 0,
    olusturma    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_gorev_kullanici ON gorev(kullanici_id, bitti);`,
    },

    /* ---------------------------- GIT ---------------------------- */
    {
      id: "git-commands",
      cat: "git",
      title: "Git: günlük kurtarma komutları",
      desc: "Dal açma, değişikliği geri alma, çakışma ve geçmiş temizleme.",
      tags: ["git", "sürüm", "commit", "branch", "kurtarma", "hata"],
      lang: "bash",
      code: `# Yeni dal aç ve geç
git switch -c ozellik/yeni-ozellik

# Değişiklikleri geçici olarak sakla / geri getir
git stash push -m "wip"
git stash pop

# Son commit'i geri al ama dosyaları koru
git reset --soft HEAD~1

# Yanlış dosyayı commit'ten çıkar (içeriği koru)
git restore --staged dosya.txt

# Uzak dalı getir ve temizle
git fetch --prune

# Çakışma sonrası
git status
git add .
git rebase --continue   # veya git merge --continue

# Geçmişte kim ne değiştirdi?
git log --oneline --graph --decorate -20`,
    },

    /* ---------------------------- ALGORİTMA ---------------------------- */
    {
      id: "algo-sort-search",
      cat: "algo",
      title: "Arama ve sıralama algoritmaları",
      desc: "Binary search, bubble/merge sort ve karmaşıklık notları.",
      tags: ["algoritma", "sıralama", "arama", "binary", "sort", "performans"],
      lang: "python",
      code: `def ikili_arama(dizi: list[int], hedef: int) -> int:
    """Sıralı dizide hedefin indeksini döndürür; yoksa -1. O(log n)."""
    sol, sag = 0, len(dizi) - 1
    while sol <= sag:
        orta = (sol + sag) // 2
        if dizi[orta] == hedef:
            return orta
        if dizi[orta] < hedef:
            sol = orta + 1
        else:
            sag = orta - 1
    return -1


def birlestirmeli_siralama(dizi: list[int]) -> list[int]:
    """Kararlı, O(n log n), ek bellek kullanır."""
    if len(dizi) <= 1:
        return dizi
    orta = len(dizi) // 2
    sol = birlestirmeli_siralama(dizi[:orta])
    sag = birlestirmeli_siralama(dizi[orta:])

    sonuc: list[int] = []
    i = j = 0
    while i < len(sol) and j < len(sag):
        if sol[i] <= sag[j]:
            sonuc.append(sol[i]); i += 1
        else:
            sonuc.append(sag[j]); j += 1
    sonuc.extend(sol[i:])
    sonuc.extend(sag[j:])
    return sonuc


if __name__ == "__main__":
    veri = [5, 2, 9, 1, 5, 6]
    print(birlestirmeli_siralama(veri))
    print(ikili_arama([1, 2, 5, 5, 6, 9], 6))`,
    },
    {
      id: "algo-fsm",
      cat: "algo",
      title: "Durum makinesi (FSM) kalıbı",
      desc: "Oyun ve uygulamalarda durum geçişlerini temiz yönetme.",
      tags: ["algoritma", "fsm", "durum", "state", "oyun", "mimari"],
      lang: "python",
      code: `from __future__ import annotations
from enum import Enum, auto


class Durum(Enum):
    BEKLE = auto()
    YURU = auto()
    ZIPLA = auto()
    SALDIR = auto()


GECISLER: dict[Durum, set[Durum]] = {
    Durum.BEKLE: {Durum.YURU, Durum.ZIPLA, Durum.SALDIR},
    Durum.YURU: {Durum.BEKLE, Durum.ZIPLA, Durum.SALDIR},
    Durum.ZIPLA: {Durum.BEKLE, Durum.YURU},
    Durum.SALDIR: {Durum.BEKLE, Durum.YURU},
}


class DurumMakinesi:
    def __init__(self) -> None:
        self.durum = Durum.BEKLE
        self.gecmis: list[Durum] = [self.durum]

    def gec(self, yeni: Durum) -> bool:
        if yeni not in GECISLER[self.durum]:
            return False
        self.durum = yeni
        self.gecmis.append(yeni)
        return True`,
    },
    {
      id: "debug-checklist",
      cat: "algo",
      title: "Hata ayıklama kontrol listesi",
      desc: "Bir kod çalışmadığında sırayla bakılacak 12 madde.",
      tags: ["hata", "debug", "sorun", "çözüm", "kontrol", "denetim"],
      lang: "text",
      code: `1. Hata mesajını tam oku: dosya, satır ve tür nedir?
2. Hatayı en küçük tekrarlanabilir örneğe indir.
3. Girdileri ve beklenen çıktıyı yaz.
4. Değişkenleri geçici log/print ile yazdır (hassas veriyi yazdırma).
5. Sınır durumlarını dene: 0, negatif, boş liste, çok büyük değer.
6. Null/undefined/None kontrollerini incele.
7. Eşzamanlılık: aynı anda iki iş aynı veriyi değiştiriyor mu?
8. Bağımlılık sürümlerini kontrol et (requirements/package.json).
9. Ortam farkı: yerelde çalışıp sunucuda çalışmıyorsa yol/izin/ortam değişkeni.
10. Son değişikliği geri alıp hatanın kaybolduğunu doğrula (git bisect).
11. Düzeltmeden sonra test ekle; aynı hata geri gelmesin.
12. Kök nedeni not et; belirtiyi değil nedeni düzelt.`,
    },

    /* ---------------------------- NODE / TS ---------------------------- */
    {
      id: "web-express",
      cat: "web",
      title: "Node.js + Express REST API (hata yönetimi)",
      desc: "Girdi doğrulama, 404, merkezi hata yakalama ve güvenli limit.",
      tags: ["node", "nodejs", "express", "api", "rest", "javascript", "backend", "sunucu"],
      lang: "js",
      code: `// npm init -y && npm install express
const express = require("express");

const app = express();
app.use(express.json({ limit: "1mb" }));

const gorevler = [];
let sonId = 0;

app.get("/api/gorevler", (req, res) => {
  res.json(gorevler);
});

app.post("/api/gorevler", (req, res) => {
  const ham = req.body && req.body.baslik ? req.body.baslik : "";
  const baslik = String(ham).trim();
  if (!baslik || baslik.length > 200) {
    return res.status(400).json({ error: "baslik 1-200 karakter olmali" });
  }
  const gorev = { id: ++sonId, baslik, tamam: false };
  gorevler.push(gorev);
  res.status(201).json(gorev);
});

app.use((req, res) => res.status(404).json({ error: "bulunamadi" }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "sunucu hatasi" });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log("http://localhost:" + PORT));`,
    },
    {
      id: "web-ts-fetch",
      cat: "web",
      title: "TypeScript: tip güvenli fetch + zaman aşımı",
      desc: "Yanıtı doğrula, 8 saniyede iptal et, hatayı anlaşılır biçimde yükselt.",
      tags: ["typescript", "ts", "fetch", "api", "tip", "javascript", "async"],
      lang: "ts",
      code: `type Kullanici = { id: number; name: string };

async function kullaniciGetir(id: number): Promise<Kullanici> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Gecersiz kullanici id");
  }

  const kontrol = new AbortController();
  const zaman = setTimeout(() => kontrol.abort(), 8000);

  try {
    const yanit = await fetch(
      "https://jsonplaceholder.typicode.com/users/" + id,
      { signal: kontrol.signal }
    );
    if (!yanit.ok) {
      throw new Error("HTTP " + yanit.status);
    }
    const veri = (await yanit.json()) as Partial<Kullanici>;
    if (typeof veri.id !== "number" || typeof veri.name !== "string") {
      throw new Error("Beklenmeyen veri bicimi");
    }
    return { id: veri.id, name: veri.name };
  } finally {
    clearTimeout(zaman);
  }
}`,
    },

    /* ---------------------------- GO ---------------------------- */
    {
      id: "go-http",
      cat: "go",
      title: "Go: minimal HTTP sunucu + JSON",
      desc: "Standart kütüphaneyle sağlık ucu, zaman aşımları ve temiz kapanış.",
      tags: ["go", "golang", "http", "api", "sunucu", "json"],
      lang: "go",
      code: `package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
)

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("/api/saglik", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "sadece GET", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		json.NewEncoder(w).Encode(map[string]string{
			"mesaj": "hazir",
			"zaman": time.Now().Format(time.RFC3339),
		})
	})

	sunucu := &http.Server{
		Addr:         ":8080",
		Handler:      mux,
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 10 * time.Second,
	}

	log.Println("http://localhost:8080")
	log.Fatal(sunucu.ListenAndServe())
}`,
    },

    /* ---------------------------- RUST ---------------------------- */
    {
      id: "rust-cli",
      cat: "rust",
      title: "Rust: dosya okuyan güvenli CLI",
      desc: "Argüman kontrolü, Result yönetimi ve anlaşılır çıkış kodu.",
      tags: ["rust", "cargo", "cli", "dosya", "hata", "terminal"],
      lang: "rust",
      code: `use std::env;
use std::fs;
use std::process::ExitCode;

fn main() -> ExitCode {
    let yol = match env::args().nth(1) {
        Some(y) => y,
        None => {
            eprintln!("Kullanim: cargo run -- dosya.txt");
            return ExitCode::FAILURE;
        }
    };

    match fs::read_to_string(&yol) {
        Ok(icerik) => {
            println!("{} satir okundu.", icerik.lines().count());
            ExitCode::SUCCESS
        }
        Err(hata) => {
            eprintln!("Dosya okunamadi ({}): {}", yol, hata);
            ExitCode::FAILURE
        }
    }
}`,
    },

    /* ---------------------------- PHP ---------------------------- */
    {
      id: "php-pdo",
      cat: "php",
      title: "PHP + PDO: güvenli veritabanı sorgusu",
      desc: "Hazırlıklı sorgu, istisna modu ve hata günlüğü; SQL enjeksiyonuna kapalı.",
      tags: ["php", "pdo", "sql", "veritabanı", "güvenlik", "mysql"],
      lang: "php",
      code: `<?php
declare(strict_types=1);

$dsn = "mysql:host=localhost;dbname=uygulama;charset=utf8mb4";
$kullanici = getenv("DB_USER") ?: "root";
$sifre = getenv("DB_PASS") ?: "";

try {
    $db = new PDO($dsn, $kullanici, $sifre, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $stmt = $db->prepare("SELECT id, ad FROM kullanicilar WHERE id = :id");
    $stmt->execute([":id" => 1]);
    $kayit = $stmt->fetch();

    echo $kayit ? htmlspecialchars($kayit["ad"], ENT_QUOTES, "UTF-8") : "Kayit yok";
} catch (PDOException $e) {
    error_log($e->getMessage());
    http_response_code(500);
    echo "Veritabani hatasi";
}`,
    },

    /* ---------------------------- DEVOPS ---------------------------- */
    {
      id: "devops-docker",
      cat: "devops",
      title: "Docker: Node uygulaması için üretim imajı",
      desc: "Çok aşamalı derleme, üretim bağımlılıkları ve root olmayan kullanıcı.",
      tags: ["docker", "dockerfile", "devops", "deploy", "node", "konteyner"],
      lang: "dockerfile",
      code: `FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]`,
    },
    {
      id: "devops-linux",
      cat: "devops",
      title: "Linux: günlük teşhis komutları",
      desc: "Disk, bellek, süreç, port ve servis sorunlarına hızlı bakış.",
      tags: ["linux", "bash", "sunucu", "log", "disk", "süreç", "devops"],
      lang: "bash",
      code: `# Disk ve bellek
df -h
free -h

# En çok yer kaplayan klasörler
du -h --max-depth=1 /var 2>/dev/null | sort -hr | head

# En çok CPU kullanan süreçler
ps -eo pid,ppid,cmd,%cpu,%mem --sort=-%cpu | head

# Portu kim dinliyor?
ss -tulpn | grep ':3000'

# Son hatalar
journalctl -p err -n 50 --no-pager

# Servis durumu
systemctl status nginx --no-pager`,
    },
  ],
};
