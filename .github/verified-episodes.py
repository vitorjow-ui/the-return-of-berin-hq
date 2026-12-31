"""List catalog episodes whose video sources are reachable on GitHub Pages."""
import concurrent.futures
import json
import posixpath
import re
import urllib.error
import urllib.request

site = "https://vitorjow-ui.github.io/the-return-of-berin-hq/"


def check(video):
    if video.get("pushEnabled") is False:
        return
    number = video.get("number")
    trailer = (video.get("id") == "trailer-the-last-thief" and video.get("kind") == "trailer" and video.get("series") == "serie-last-scape" and video.get("pushId") == "video-episodio-20270101")
    if not trailer and (type(number) is not int or number < 1):
        return
    identifiers = {} if trailer else {
        "serie-berin": f"video-episodio-{number}",
        # Use the established wire format for devices still on an older service worker.
        "serie-last-scape": f"video-episodio-{1000 + number}",
        "serie-berin-origens": f"video-berin-origens-episodio-{number:02d}",
    }
    identifier = "video-episodio-20270101" if trailer else identifiers.get(video.get("series"))
    if not identifier or len(identifier) > 32 or (not trailer and identifier != video.get("id")):
        return
    path = video["path"]
    release = trailer and video.get("releaseAsset") is True and re.fullmatch(r"https://github\.com/vitorjow-ui/the-return-of-berin-hq/releases/download/the-last-thief-trailer-oficial-jan2027/the-last-thief-trailer-oficial-1080p\.mp4", path)
    if not release and (not re.fullmatch(r"video/[a-zA-Z0-9_./-]+\.(mp4|m3u8)(\?[a-zA-Z0-9_=-]+)?", path) or not posixpath.normpath(path).startswith("video/")):
        raise ValueError("Invalid media path")
    request = urllib.request.Request(path if release else site + path, method="HEAD")
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            if response.status == 200:
                title = video["title"]
                if trailer:
                    title = "The Last Thief: trailer oficial"
                elif video.get("series") == "serie-last-scape":
                    title = f"The Last Thief: {title}"
                return {"id": identifier, "title": title}
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise


with urllib.request.urlopen(site + "catalogo.json", timeout=15) as response:
    catalog = json.load(response)
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    print(json.dumps([video for video in pool.map(check, catalog["videos"]) if video]))
