# four scene jobs, each many lights; they wait in line side by side
N='{"nodrops":1}'
bash work/LOOK/m.sh n_S09 S09 20+89+132 n9 .5 48 '{}' '[{"name":"a"}]' &
bash work/LOOK/m.sh n_S02 S02 36 n2 .5 64 '{}' '[{"name":"a"},{"name":"b","fill":4},{"name":"c","fill":4,"hair":0.25,"key":0.5}]' &
bash work/LOOK/m.sh n_S10 S10 60+85 n0 .5 48 '{}' '[{"name":"a"}]' &
bash work/LOOK/m.sh n_S03 S03 40 n3 .5 48 '{}' '[{"name":"a"}]' &
wait
