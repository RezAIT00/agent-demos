import io
s=io.open('../music-box-city.html',encoding='utf-8').read()
js=s.split('<script type="module">')[1].split('</script>')[0]
io.open('check.mjs','w',encoding='utf-8',newline='\n').write(js)
