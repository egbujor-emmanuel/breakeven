# bash sheet.sh <scene> <t1> ... <t6>: a contact sheet of six moments
s=$1; shift; i=0; a=(); for t in "$@"; do ffmpeg -y -loglevel error -ss $t -i clips/$s.mp4 -frames:v 1 -vf scale=960:540 out/$s-$i.png; a+=(-i out/$s-$i.png); i=$((i+1)); done
ffmpeg -y -loglevel error "${a[@]}" -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[4][5]hstack[c];[a][b][c]vstack=3" out/$s-grid.png; rm -f out/$s-[0-9].png
