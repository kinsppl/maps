#include <bits/stdc++.h>
using namespace std; typedef long long ll; typedef unsigned long long ull;
struct P{int x,y;}; struct L{vector<P> p;int n,k,f;bool b0,b1;}; 
struct Ins{int s;double t;P p;};
vector<L> ls; vector<vector<Ins>> ins;
ull key(P a){return((ull)(unsigned)a.x<<32)|(unsigned)a.y;}
vector<int> uf; int F(int a){while(uf[a]!=a)a=uf[a]=uf[uf[a]];return a;}
int main(int c,char**v){string C=v[1];vector<string> K;{ifstream f(C+".kinds");string s;while(getline(f,s))K.push_back(s);}
 ifstream f(C+".roads",ios::binary);int h[7];
 while(f.read((char*)h,28)){vector<P> q(h[5]);f.read((char*)q.data(),8*h[5]);ll x0=(ll)h[0]*4096,y0=(ll)h[1]*4096,x1=x0+4096,y1=y0+4096;
  L cur{{},h[2],h[3],h[4],false,false};auto flush=[&](bool b){if(cur.p.size()>1){cur.b1=b;ls.push_back(cur);}cur.p.clear();cur.b0=false;};
  for(size_t i=0;i+1<q.size();i++){double ax=q[i].x,ay=q[i].y,dx=q[i+1].x-ax,dy=q[i+1].y-ay,t0=0,t1=1;bool ok=true;double pp[4]={-dx,dx,-dy,dy},qq[4]={ax-x0,x1-ax,ay-y0,y1-ay};
   for(int e=0;e<4;e++){if(pp[e]==0){if(qq[e]<0)ok=false;}else{double r=qq[e]/pp[e];if(pp[e]<0)t0=max(t0,r);else t1=min(t1,r);}}
   if(!ok||t0>=t1){flush(true);continue;}
   P a{(int)lround(ax+t0*dx),(int)lround(ay+t0*dy)},b{(int)lround(ax+t1*dx),(int)lround(ay+t1*dy)};
   if(cur.p.empty()){cur.p.push_back(a);cur.b0=t0>0;} if(key(b)!=key(cur.p.back()))cur.p.push_back(b); if(t1<1)flush(true);}
  flush(false);}
 int N=ls.size();ins.resize(N);const int G=256;unordered_map<ull,vector<pair<int,int>>> grid;grid.reserve(1<<21);
 for(int i=0;i<N;i++)for(size_t s=0;s+1<ls[i].p.size();s++){P a=ls[i].p[s],b=ls[i].p[s+1];int gx0=(min(a.x,b.x)-4)/G,gx1=(max(a.x,b.x)+4)/G,gy0=(min(a.y,b.y)-4)/G,gy1=(max(a.y,b.y)+4)/G;for(int x=gx0;x<=gx1;x++)for(int y=gy0;y<=gy1;y++)grid[key({x,y})].push_back({i,(int)s});}
 auto near=[&](P a,P b,P q,double&t){double dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;t=l?((q.x-a.x)*dx+(q.y-a.y)*dy)/l:0;t=max(0.,min(1.,t));return hypot(a.x+t*dx-q.x,a.y+t*dy-q.y);};
 ll snaps=0,cross=0;
 auto isb=[&](P p){return p.x%4096==0||p.y%4096==0;};
 for(int i=0;i<N;i++)for(int e=0;e<2;e++){P q=e?ls[i].p.back():ls[i].p[0];auto it=grid.find(key({q.x/G,q.y/G}));if(it==grid.end())continue;for(auto&[j,s]:it->second){if(j==i)continue;P a=ls[j].p[s],b=ls[j].p[s+1];if(key(a)==key(q)||key(b)==key(q))continue;double t,d=near(a,b,q,t);if(d<=3.5){ins[j].push_back({s,t,q});snaps++;}}}
 for(auto&g:grid){auto&V=g.second;int cx=(int)(g.first>>32),cy=(int)(g.first&0xffffffff);for(size_t u=0;u<V.size();u++)for(size_t w=u+1;w<V.size();w++){auto[i,s]=V[u];auto[j,r]=V[w];if(i==j)continue;if((ls[i].f|ls[j].f)&3)continue;P a=ls[i].p[s],b=ls[i].p[s+1],p=ls[j].p[r],q=ls[j].p[r+1];double d=(double)(b.x-a.x)*(q.y-p.y)-(double)(b.y-a.y)*(q.x-p.x);if(!d)continue;double t=((double)(p.x-a.x)*(q.y-p.y)-(double)(p.y-a.y)*(q.x-p.x))/d,z=((double)(p.x-a.x)*(b.y-a.y)-(double)(p.y-a.y)*(b.x-a.x))/d;if(t<0||t>1||z<0||z>1)continue;P m{(int)lround(a.x+t*(b.x-a.x)),(int)lround(a.y+t*(b.y-a.y))};if(m.x/G!=cx||m.y/G!=cy)continue;ins[i].push_back({s,t,m});ins[j].push_back({r,z,m});cross++;}}
 unordered_map<ull,int> id;id.reserve(1<<22);vector<P> no;auto nid=[&](P p){auto[it,nw]=id.try_emplace(key(p),(int)no.size());if(nw)no.push_back(p);return it->second;};
 vector<vector<int>> path(N);
 for(int i=0;i<N;i++){auto&I=ins[i];sort(I.begin(),I.end(),[](const Ins&a,const Ins&b){return a.s!=b.s?a.s<b.s:a.t<b.t;});size_t k=0;for(size_t s=0;s<ls[i].p.size();s++){int n=nid(ls[i].p[s]);if(path[i].empty()||path[i].back()!=n)path[i].push_back(n);while(k<I.size()&&I[k].s==(int)s){int m=nid(I[k].p);if(path[i].back()!=m)path[i].push_back(m);k++;}}}
 uf.resize(no.size());iota(uf.begin(),uf.end(),0);
 {vector<int> b;for(int i=0;i<(int)no.size();i++)if(isb(no[i]))b.push_back(i);unordered_map<ull,vector<int>> m;for(int i:b)m[key({no[i].x/8,no[i].y/8})].push_back(i);for(int i:b)for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){auto it=m.find(key({no[i].x/8+x,no[i].y/8+y}));if(it!=m.end())for(int j:it->second)if(j>i&&hypot(no[i].x-no[j].x,no[i].y-no[j].y)<=5)uf[F(i)]=F(j);}}
 struct E{int a,b,n,k,f;vector<int> g;};vector<E> es;set<tuple<int,int,int>> seen;
 for(int i=0;i<N;i++)for(size_t s=0;s+1<path[i].size();s++){int a=F(path[i][s]),b=F(path[i][s+1]);if(a==b)continue;if(!seen.insert({min(a,b),max(a,b),ls[i].k}).second)continue;es.push_back({a,b,ls[i].n,ls[i].k,ls[i].f,{}});}
 vector<vector<int>> ad(no.size());for(int i=0;i<(int)es.size();i++){ad[es[i].a].push_back(i);ad[es[i].b].push_back(i);}
 auto thru=[&](int n){if(ad[n].size()!=2)return false;E&a=es[ad[n][0]],&b=es[ad[n][1]];return ad[n][0]!=ad[n][1]&&a.n==b.n&&a.k==b.k&&a.f==b.f&&(!(a.f&12)||((a.b==n)!=(b.b==n)));};
 vector<char> used(es.size());vector<E> out;
 auto walk=[&](int n,int e){E o{n,0,es[e].n,es[e].k,es[e].f,{n}};bool rev=es[e].b==n;int cur=n;while(1){used[e]=1;cur=es[e].a==cur?es[e].b:es[e].a;o.g.push_back(cur);if(cur==n||!thru(cur))break;int e2=ad[cur][0]==e?ad[cur][1]:ad[cur][0];if(used[e2])break;e=e2;}o.b=cur;if(rev){reverse(o.g.begin(),o.g.end());swap(o.a,o.b);}out.push_back(o);};
 for(int n=0;n<(int)no.size();n++)if(F(n)==n&&!thru(n))for(int e:ad[n])if(!used[e])walk(n,e);
 for(int e=0;e<(int)es.size();e++)if(!used[e])walk(es[e].a,e);
 // modes
 vector<int> dr(K.size()),wk(K.size());static set<string> D{"residential","service","tertiary","secondary","unclassified","primary","motorway","motorway_link","secondary_link","primary_link","tertiary_link","trunk","trunk_link","living_street","road","alley","driveway","parking_aisle"},X{"motorway","motorway_link","trunk_link","raceway","busway","bus_stop","platform","escape","disused","corridor"};
 for(size_t i=0;i<K.size();i++){dr[i]=D.count(K[i]);wk[i]=!X.count(K[i]);}
 int M=no.size();vector<vector<int>> fw(M),bw(M);vector<int> w(M);iota(w.begin(),w.end(),0);uf=w;
 vector<int> mode(out.size());for(int i=0;i<(int)out.size();i++){E&e=out[i];bool priv=e.f&16;int m=0;if(wk[e.k]&&!priv){m|=1;uf[F(e.a)]=F(e.b);}if(dr[e.k]&&!priv){if(!(e.f&8)){m|=2;fw[e.a].push_back(e.b);bw[e.b].push_back(e.a);}if(!(e.f&4)){m|=4;fw[e.b].push_back(e.a);bw[e.a].push_back(e.b);}}mode[i]=m;}
 map<int,int> cs;for(auto&e:out)if(1)cs[F(e.a)]++;int bw0=0,bc=0;ll wt=0;for(int i=0;i<(int)out.size();i++)if(mode[i]&1)wt++;for(auto&k:cs)if(k.second>bc){bc=k.second;bw0=k.first;}
 int seed=0;size_t bd=0;vector<char> R(M),B(M);
 auto bfs=[&](vector<vector<int>>&g,vector<char>&s,int a){fill(s.begin(),s.end(),0);vector<int> q{a};s[a]=1;for(size_t i=0;i<q.size();i++)for(int b:g[q[i]])if(!s[b]){s[b]=1;q.push_back(b);}return q.size();};
 mt19937 rng(1);for(int t=0;t<12;t++){int a=out[rng()%out.size()].a;if(fw[a].empty())continue;size_t s=min(bfs(fw,R,a),bfs(bw,B,a));if(s>bd){bd=s;seed=a;}}bfs(fw,R,seed);bfs(bw,B,seed);
 ll dt=0,ds=0,ws=0;double wl=0,wa=0,dl=0,da=0;auto len=[&](E&e){double l=0;for(size_t i=1;i<e.g.size();i++)l+=hypot(no[e.g[i]].x-no[e.g[i-1]].x,no[e.g[i]].y-no[e.g[i-1]].y);return l;};
 ofstream o(C+".graph",ios::binary);vector<int> nm(M,-1);vector<P> on;auto gn=[&](int n){if(nm[n]<0){nm[n]=on.size();on.push_back(no[n]);}return nm[n];};vector<int> buf;int ne=0;
 for(int i=0;i<(int)out.size();i++){E&e=out[i];double l=len(e);bool win=(mode[i]&1)&&F(e.a)==bw0;bool din=(mode[i]&6)&&R[e.a]&&B[e.a]&&R[e.b]&&B[e.b];if(mode[i]&1){wa+=l;if(win)wl+=l;}if(mode[i]&6){dt++;da+=l;if(din){ds++;dl+=l;}}int m=(win?1:0)|(din?mode[i]&6:0);if(!m)continue;if(e.f&2)m|=8;ne++;buf.insert(buf.end(),{gn(e.a),gn(e.b),e.n,e.k,m,(int)e.g.size()-2});for(size_t j=1;j+1<e.g.size();j++){buf.push_back(no[e.g[j]].x);buf.push_back(no[e.g[j]].y);}}
 int hd[2]={(int)on.size(),ne};o.write((char*)hd,8);o.write((char*)on.data(),8*on.size());o.write((char*)buf.data(),4*buf.size());
 printf("%s lines %d snaps %lld cross %lld | nodes %zu edges %d ints %zu | walk network joined %.2f%% | drive joined %.2f%%\n",C.c_str(),N,snaps,cross,on.size(),ne,buf.size(),100*wl/wa,100*dl/da);}
