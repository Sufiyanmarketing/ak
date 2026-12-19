#!/bin/zsh
# snap.sh <project> <name> t1,t2,...   stills at those times -> qa/snap/<name>/ and one sheet qa/snap/<name>.jpg (5 across)
# Take one mid-scene and three across every cut (cut-0.1, cut, cut+0.15), plus every lockup at the moment it is complete.
P=${1:A}; N=$2; T=$3
cd "$P" && mkdir -p qa/snap && rm -rf qa/snap/$N
npx --yes hyperframes@0.10.41 snapshot --at $T --no-end -o qa/snap/$N >/dev/null 2>qa/snap/$N.err
C=$(ls qa/snap/$N/frame-*.png | wc -l | tr -d ' ')
ffmpeg -v error -y -pattern_type glob -i "qa/snap/$N/frame-*.png" -vf "scale=432:-2,tile=5x$(( (C + 4) / 5 )):padding=4" -frames:v 1 -q:v 3 qa/snap/$N.jpg
echo "$C stills -> $P/qa/snap/$N.jpg"
