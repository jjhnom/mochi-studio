"""Build the EP13-02 revision from the existing production workflow."""
import json
from pathlib import Path
import sys
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image, ImageDraw, ImageFilter, ImageOps
import numpy as np

STUDIO = Path(__file__).resolve().parents[2]
ORIGINAL = STUDIO / "output" / "ep13-ltx"
PACKAGE = STUDIO / "output" / "ep13-ltx-02-v2"
INPUT = PACKAGE / "input"
WORKFLOW = PACKAGE / "EP13_02_production_v2.json"
START = "ep13-02-desk-v2.png"
MASK = "ep13-02-lock-v2.png"
SIZE = (576, 1024)
ORIGINAL_SIZE = (948, 1659)

# Original desk image coordinates. White restores the static plate.
# The contour allows the fur edges to move, while reaching into the gap
# between the ears to preserve the vertical and horizontal window bars.
HEAD_AND_EARS = [
    (172, 230), (192, 198), (256, 174), (308, 178),
    (363, 223), (397, 279), (423, 350), (440, 424),
    (445, 436), (467, 437), (478, 398), (492, 317),
    (520, 244), (567, 192), (624, 173), (672, 181),
    (718, 209), (744, 259), (744, 338), (728, 406),
    (706, 466), (688, 527), (725, 578), (771, 647),
    (814, 720), (843, 802), (839, 880), (811, 952),
    (742, 1006), (649, 1044), (531, 1051), (422, 1052),
    (325, 1043), (227, 1025), (146, 980), (96, 927),
    (73, 856), (75, 766), (107, 685), (151, 615),
    (201, 564), (243, 530), (239, 472), (217, 422),
    (194, 366), (175, 302), (166, 254),
]

POSITIVE = (
    "A locked eye-level portrait of Mochi at her oak office desk, in one clean 3D animated shot. "
    "Her soft ivory cheek fur, carrot hairpin and large dark chestnut irises match the opening image. "
    "Narrow almond-shaped eye openings, slightly lowered upper lids, and thin tapered outer lashes stay consistent as she reads. "
    "The phone stands perfectly still in both white paws, its rigid orange back and two round dark lenses facing the camera. "
    "Keeping her shoulders and paws at rest, she makes a tiny, deliberate downward nod once, as if committing to a decision. "
    "Her pupils follow the phone and her mouth remains closed in a faint smile. "
    "Only the ear tips settle a few millimeters after her head, then she holds the pose, breathing gently. "
    "The camera, sunlight, window grid, chair and plant stay fixed."
)
NEGATIVE = (
    "round wide open eyes, bulging eyes, enlarging iris, distorted eyelids, facial drift, color shift, "
    "new expression, head bounce, large ear flop, fast motion, zoom, panning, camera shake, moving window grid, "
    "wobbling background, changed light, flicker, motion smear, rotating phone, warped handset, "
    "extra camera lenses, moving paws, fused paws, extra fingers, open mouth, lip sync, captions, logo"
)


def fit(image):
    return ImageOps.fit(image, SIZE, method=Image.Resampling.LANCZOS)


def make_mask():
    mask = Image.new("L", ORIGINAL_SIZE, 255)
    ImageDraw.Draw(mask).polygon(HEAD_AND_EARS, fill=0)
    mask = fit(mask.filter(ImageFilter.GaussianBlur(radius=8)))
    # Preserve the fully static areas at exactly 0 or 255 after resampling.
    mask = mask.point(lambda value: 0 if value <= 1 else 255 if value >= 254 else value)
    mask.save(INPUT / MASK)
    return mask


def make_start(edited, original):
    from eyes import replace_eyes

    start = fit(replace_eyes(original, edited))
    start.save(INPUT / START)
    return start


def make_workflow():
    source = ORIGINAL / "production" / "EP13_02.json"
    graph = json.loads(source.read_text(encoding="utf-8-sig"))
    nodes = {node["id"]: node for node in graph["nodes"]}
    for node_id in (78, 101):
        nodes[node_id]["widgets_values"][0] = START
    nodes[103]["widgets_values"][0] = MASK
    nodes[82]["widgets_values"][0] = 18
    nodes[104]["title"] = "05   창틀과 휴대폰 고정"
    nodes[101]["title"] = "고정 원본   /   창틀·폰·앞발"
    nodes[103]["title"] = "흰 영역 고정   /   귀 사이 + 폰"
    nodes[6]["widgets_values"][0] = POSITIVE
    nodes[7]["widgets_values"][0] = NEGATIVE
    nodes[76]["size"] = [382, 345]
    nodes[76]["widgets_values"][0] = (
        "EP.13  /  02  적금부터 넣고  v2\n"
        "576 × 1024  ·  49 frames  ·  24 fps\n\n"
        "작은 끄덕임 한 번. 시선이 먼저 움직이고 귀 끝이 살짝 가라앉는다.\n"
        "휴대폰과 양 앞발은 같은 자세를 유지한다.\n\n"
        "이 패키지 input의 PNG 두 개를 ComfyUI/input에 복사하고 Run.\n"
        "결과는 output/EP13/production에 EP13_02_v2로 저장."
    )
    prefix = "EP13/production/EP13_02_v2"
    nodes[106]["widgets_values"][0] = prefix
    nodes[108]["widgets_values"][0] = prefix + "_end"
    WORKFLOW.write_text(json.dumps(graph, ensure_ascii=False, indent=2), encoding="utf-8")
    return graph


def verify(graph, mask):
    # The revised graph inherits all node connections from the used base graph.
    nodes = {node["id"]: node for node in graph["nodes"]}
    links = {link[0]: link for link in graph["links"]}
    for link_id, from_node, out_port, to_node, in_port, kind in links.values():
        port = nodes[from_node]["outputs"][out_port]
        assert port["type"] == nodes[to_node]["inputs"][in_port]["type"] == kind
        assert link_id in port["links"]
        assert nodes[to_node]["inputs"][in_port]["link"] == link_id
    for key in (78, 101, 103):
        with Image.open(INPUT / nodes[key]["widgets_values"][0]) as image:
            assert image.size == SIZE
            image.verify()
    assert nodes[95]["widgets_values"][:4] == [576, 1024, 49, 1]
    assert nodes[69]["widgets_values"] == nodes[105]["widgets_values"] == [24]
    assert nodes[107]["widgets_values"] == [48, 1]
    assert all(links[nodes[key]["inputs"][0]["link"]][1] == 104 for key in (105, 107))
    fixed = np.array(mask) == 255
    for x, y in [(452, 256), (460, 387), (200, 96), (860, 580), (443, 1140), (511, 1175),
                 (540, 1240), (380, 1240), (645, 1230), (480, 1490)]:
        assert fixed[round(y * 1024 / 1659), round((x - 7.4) * 576 / 933.2)], (x, y)
    for x, y in [(273, 249), (571, 268), (396, 842), (629, 841)]:
        assert not fixed[round(y * 1024 / 1659), round((x - 7.4) * 576 / 933.2)], (x, y)
    print(f"{len(nodes)} nodes, {len(links)} links, {fixed.mean():.1%} fully locked")
    print("49 frames, 24 fps, MP4 and end frame")


def build(edited_path):
    INPUT.mkdir(parents=True, exist_ok=True)
    original = Image.open(ORIGINAL / "input" / "ep13-desk.png").convert("RGB")
    edited = edited_path.resolve()
    make_start(edited, original)
    mask = make_mask()
    graph = make_workflow()
    verify(graph, mask)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
