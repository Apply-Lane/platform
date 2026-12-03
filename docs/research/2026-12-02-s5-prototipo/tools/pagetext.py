import sys, html.parser, re
class P(html.parser.HTMLParser):
    SKIP = {"script","style","noscript","svg","head","template"}
    BLOCK = {"p","div","li","br","h1","h2","h3","h4","h5","h6","section","article","tr","ul","ol","header","footer","time"}
    def __init__(self):
        super().__init__(); self.out=[]; self.skip=0
    def handle_starttag(self,t,a):
        if t in self.SKIP: self.skip+=1
        if t in self.BLOCK: self.out.append("\n")
        if t=="li": self.out.append("- ")
    def handle_endtag(self,t):
        if t in self.SKIP and self.skip: self.skip-=1
        if t in self.BLOCK: self.out.append("\n")
    def handle_data(self,d):
        if not self.skip: self.out.append(d)
p=P(); p.feed(open(sys.argv[1],encoding="utf-8",errors="replace").read())
t="".join(p.out)
t=re.sub(r"[ \t\xa0]+"," ",t); t=re.sub(r"\n\s*\n+","\n\n",t)
print(t.strip())
