"""Prepara uma foto para o site: gira para o lado certo, tira os dados escondidos
(local, aparelho, data), reduz a 1600 px no lado maior e salva em WebP.

Uso: python ferramentas/preparar_foto.py foto-do-celular.jpg casa-centro-sala
Cria img/imoveis/casa-centro-sala.webp. Precisa do Pillow: pip install pillow
"""
import re
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageCms, ImageOps, UnidentifiedImageError

LADO = 1600
PESO = 500_000
PASTA = Path(__file__).resolve().parent.parent / "img" / "imoveis"


def preparar(origem, destino):
    with Image.open(origem) as im:
        im = ImageOps.exif_transpose(im)
        perfil = im.info.get("icc_profile")
        im = im.convert("RGB")
        if perfil:  # traz a cor para o padrão da web antes de descartar o perfil
            try:
                im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(BytesIO(perfil)), ImageCms.createProfile("sRGB"))
            except ImageCms.PyCMSError:
                pass
        im.thumbnail((LADO, LADO), Image.Resampling.LANCZOS)
        limpa = Image.new("RGB", im.size)  # imagem nova: nada escondido vem junto
        limpa.paste(im)
    for qualidade in (82, 74, 66, 58, 50):
        saida = BytesIO()
        limpa.save(saida, "WEBP", quality=qualidade, method=6)
        if saida.tell() <= PESO:
            break
    Path(destino).write_bytes(saida.getvalue())
    return limpa.size, saida.tell()


def principal(args):
    if len(args) != 2:
        sys.exit(__doc__)
    origem, nome = Path(args[0]), args[1].removesuffix(".webp")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", nome):
        sys.exit("O nome só pode ter letras minúsculas sem acento, números e hífen. Nunca o nome da rua.")
    destino = PASTA / f"{nome}.webp"
    if destino.exists():
        sys.exit(f"Já existe {destino.name}. Escolha outro nome ou apague a foto antiga.")
    try:
        (w, h), peso = preparar(origem, destino)
    except FileNotFoundError:
        sys.exit(f"Não encontrei {origem}.")
    except UnidentifiedImageError:
        sys.exit("Não consegui abrir a foto. Se for HEIC, do iPhone, exporte como JPG primeiro.")
    print(f"Pronta: img/imoveis/{destino.name}, {w}x{h}, {round(peso / 1024)} KB.")
    print("Antes de publicar, confira na foto: placa de rua, número da porta, placa de carro e pessoas.")


if __name__ == "__main__":
    principal(sys.argv[1:])
