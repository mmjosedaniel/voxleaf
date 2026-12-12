"""Exercise CCF-C05 with the actual isolated v9 decoder and shared fixtures."""

import hashlib
import json
import sys
from pathlib import Path


def check_origin() -> None:
    executable = Path(sys.executable).resolve(strict=True)
    package = executable.parents[1]
    if (
        not sys.flags.isolated
        or not sys.dont_write_bytecode
        or package.name != "voxleaf-chatterbox-v9"
        or executable != package / "runtime/python.exe"
    ):
        raise ValueError("unexpected-interpreter")
    manifest = json.loads((package / "runtime-manifest-v9.json").read_bytes())
    if (
        manifest["packageId"] != package.name
        or manifest["packageVersion"] != "9"
        or manifest["pythonPath"] != "runtime/python.exe"
        or manifest["serviceModule"] != "voxleaf_tts.chatterbox_service"
    ):
        raise ValueError("unexpected-runtime")

    from voxleaf_tts import protocol
    from voxleaf_tts.generated import protocol_schemas

    if (
        protocol.PROTOCOL_VERSION != 1
        or protocol.SCHEMAS_BY_ID is not protocol_schemas.SCHEMAS_BY_ID
    ):
        raise ValueError("unexpected-decoder")
    hashes = {entry["path"]: entry["sha256"] for entry in manifest["files"]}
    for path, relative in (
        (executable, "runtime/python.exe"),
        (Path(protocol.__file__), "runtime/Lib/site-packages/voxleaf_tts/protocol.py"),
        (
            Path(protocol_schemas.__file__),
            "runtime/Lib/site-packages/voxleaf_tts/generated/protocol_schemas.py",
        ),
    ):
        if path.resolve(strict=True) != package / relative or (
            hashlib.sha256(path.read_bytes()).hexdigest() != hashes[relative]
        ):
            raise ValueError("unexpected-origin")


def main() -> int:
    check_origin()
    from voxleaf_tts.protocol import (
        ProtocolFailure,
        ProtocolReason,
        decode_control_payload,
    )

    fixtures = (
        Path(__file__).resolve().parents[1]
        / "packages/shared/fixtures/contracts/tts-protocol-control/v1"
    )
    vectors = json.loads((fixtures / "ccf-identifier-vectors.json").read_bytes())
    if len(vectors) != 26 or len({case["name"] for case in vectors}) != 26:
        raise ValueError("unexpected-vector-set")
    ordinary = (fixtures / "valid-synthesize.json").read_bytes()
    control = json.loads(ordinary)
    mismatches = []
    accepted = rejected = followups = 0
    for field in ("requestId", "sessionId"):
        for index, case in enumerate(vectors, start=1):
            message = json.loads(ordinary)
            identifier = case["value"] * case.get("repeat", 1)
            target = message if field == "requestId" else message["segment"]
            target[field] = identifier
            try:
                result = decode_control_payload(json.dumps(message).encode("utf-8"))
            except ProtocolFailure as error:
                matched = (
                    case["valid"] is False
                    and error.reason is ProtocolReason.INVALID_MESSAGE
                )
                rejected += 1
                if decode_control_payload(ordinary) != control:
                    raise ValueError("ascii-followup-failed")
                followups += 1
            else:
                matched = case["valid"] is True and result == message
                accepted += 1
            if not matched:
                mismatches.append(f"{field}:{index}")
    print(
        json.dumps(
            {
                "result": "fail" if mismatches else "pass",
                "packageVersion": "9",
                "vectorsPerField": len(vectors),
                "accepted": accepted,
                "rejected": rejected,
                "asciiFollowups": followups,
                "mismatches": mismatches,
            }
        )
    )
    return int(bool(mismatches))


def report_failure(*_args: object) -> None:
    """Keep decoder exceptions, fixture contents and private paths out of logs."""
    print(json.dumps({"result": "fail", "error": "v9-identifier-probe-failed"}))


if __name__ == "__main__":
    sys.excepthook = report_failure
    sys.exit(main())
