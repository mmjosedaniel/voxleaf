# Frozen v6 normalizer fixture

`narration-normalizer.ts.txt` contains the exact bytes of
`packages/epub/src/narration/narration-normalizer.ts` at the v6 authority commit
`9a2f74845853e84635b419a4e65170c9a2c207ee`.
SHA-256: `8bee1b480a81a96b105df32cf85eaf65f6e42bae382e152e89adbaa02353db74`.

Piper v6 and the earlier v4/v5 corpora identify these bytes. R7-05
changed the production normalizer. The [archive check](../../test_benchmark_archive.py)
verifies the original bytes directly against the v6 authority without
copying or executing them. A current, altered or missing copy fails that
check. Do not regenerate this input from current source or repin the
frozen profile.
