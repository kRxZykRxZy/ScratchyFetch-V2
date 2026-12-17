package proxy
import (
 "context"
 "encoding/json"
 "fmt"
 "io"
 "log"
 "net/http"
 "net/url"
 "regexp"
 "strconv"
 "strings"
 "time"
 "github.com/PuerkitoBio/goquery"
 xhtml "golang.org/x/net/html"
)
const (
 scratchAPI = "https://api.scratch.mit.edu"
 scratchSite = "https://scratch.mit.edu"
 scratchDiscuss = "https://scratch.mit.edu/discuss"
)
var (
 upstreamClient = &http.Client{Timeout: 25*time.Second}
 scraperClient = &http.Client{Timeout: 20*time.Second}
 topicIDRe = regexp.MustCompile("/discuss/topic/([0-9]+)(?:/|$|[?#])")
 forumIDRe = regexp.MustCompile("/discuss/([0-9]+)(?:/|$|[?#])")
 postIDRe = regexp.MustCompile("^p?([0-9]+)$")
 commentIDRe = regexp.MustCompile("(?:comments-|comment-)?([0-9]+)$")
 userPathRe = regexp.MustCompile("/users/([^/?#]+)")
)
type forumCategory struct {
 ID string "json:\"id\""
 Name string "json:\"name\""
 Description string "json:\"description\""
 TopicCount int "json:\"topic_count\""
 PostCount int "json:\"post_count\""
}
type forumTopic struct {
 ID string "json:\"id\""
 Title string "json:\"title\""
 Author string "json:\"author\""
 AuthorID int "json:\"author_id\""
 PostCount int "json:\"post_count\""
 ViewCount int "json:\"view_count\""
 DateCreated string "json:\"date_created\""
 Category string "json:\"category\""
}
type forumPost struct {
 ID int "json:\"id\""
 Author string "json:\"author\""
 AuthorID int "json:\"author_id\""
 Content string "json:\"content\""
 DateCreated string "json:\"date_created\""
 PostNumber int "json:\"post_number\""
}
type forumTopicsResponse struct {
 Topics []forumTopic "json:\"topics\""
 Page int "json:\"page\""
 TotalPages int "json:\"total_pages\""
 HasMore bool "json:\"has_more\""
}
type forumTopicDetail struct {
 ID string "json:\"id\""
 Title string "json:\"title\""
 Author string "json:\"author\""
 AuthorID int "json:\"author_id\""
 Posts []forumPost "json:\"posts\""
 Page int "json:\"page\""
 TotalPages int "json:\"total_pages\""
 HasMore bool "json:\"has_more\""
}
type profileComment struct {
 ID string "json:\"id\""
 Author string "json:\"author\""
 Content string "json:\"content\""
 DateCreated string "json:\"date_created\""
}
type profileCommentsResponse struct {
 Comments []profileComment "json:\"comments\""
 Page int "json:\"page\""
 TotalPages int "json:\"total_pages\""
 HasMore bool "json:\"has_more\""
}
func Handler() http.Handler {
 return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
  path := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/proxy/"), "/")
  if path == "forums" || strings.HasPrefix(path, "forums/") {
   handleForumRoutes(w, r, path); return
  }
  parts := strings.Split(path, "/")
  if len(parts)==3 && parts[0]=="users" && parts[2]=="comments" {
   handleProfileComments(w, r, parts[1]); return
  }
  targetURL := scratchAPI + "/" + path
  if r.URL.RawQuery!="" { targetURL += "?" + r.URL.RawQuery }
  req, err := http.NewRequestWithContext(r.Context(), r.Method, targetURL, r.Body)
  if err!=nil { http.Error(w,"failed to create upstream request",http.StatusInternalServerError); return }
  for key, values := range r.Header {
   if strings.EqualFold(key,"Host") || strings.EqualFold(key,"User-Agent") { continue }
   for _, value := range values { req.Header.Add(key,value) }
  }
  req.Header.Set("User-Agent","Mozilla/5.0 (compatible; ScratchyFetch/2.0)")
  req.Host="api.scratch.mit.edu"
  resp,err:=upstreamClient.Do(req)
  if err!=nil { log.Printf("Scratch API proxy error for %s: %v",path,err); http.Error(w,"Scratch API upstream unavailable",http.StatusBadGateway); return }
  defer resp.Body.Close()
  for key,values:=range resp.Header { for _,value:=range values { w.Header().Add(key,value) } }
  w.WriteHeader(resp.StatusCode)
  if _,err:=io.Copy(w,resp.Body); err!=nil { log.Printf("proxy response copy error: %v",err) }
 })
}
func ProxyURL(path string) string { u,_:=url.JoinPath(scratchAPI,path); return u }
func writeJSON(w http.ResponseWriter,status int,value any) {
 w.Header().Set("Content-Type","application/json; charset=utf-8")
 w.WriteHeader(status)
 if err:=json.NewEncoder(w).Encode(value); err!=nil { log.Printf("JSON response encoding error: %v",err) }
}
func fetchHTML(ctx context.Context,target string)(*goquery.Document,error) {
 req,err:=http.NewRequestWithContext(ctx,http.MethodGet,target,nil); if err!=nil{return nil,err}
 req.Header.Set("User-Agent","Mozilla/5.0 (compatible; ScratchyFetch/2.0)")
 req.Header.Set("Accept","text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
 req.Header.Set("Accept-Language","en-US,en;q=0.9")
 resp,err:=scraperClient.Do(req); if err!=nil{return nil,err}; defer resp.Body.Close()
 if resp.StatusCode<200 || resp.StatusCode>=300 {
  body,_:=io.ReadAll(io.LimitReader(resp.Body,512))
  return nil,fmt.Errorf("Scratch returned HTTP %d: %s",resp.StatusCode,strings.TrimSpace(string(body)))
 }
 return goquery.NewDocumentFromReader(resp.Body)
}
func requestedPage(r *http.Request) int { page,err:=strconv.Atoi(r.URL.Query().Get("page")); if err!=nil||page<1{return 1}; return page }
func totalPages(doc *goquery.Document) int {
 total:=1
 doc.Find(".pagination a.page, .pagination a[href*='page='], a.page[href]").Each(func(_ int,link *goquery.Selection) {
  if n:=parseNumber(link.Text()); n>total { total=n }
  if href,ok:=link.Attr("href"); ok { if parsed,err:=url.Parse(href);err==nil { if n,err:=strconv.Atoi(parsed.Query().Get("page"));err==nil&&n>total { total=n } } }
 })
 return total
}
func parseNumber(value string) int {
 value=strings.ReplaceAll(strings.TrimSpace(value),",","")
 fields:=strings.Fields(value); if len(fields)==0{return 0}
 n:=strings.Trim(fields[0],"#.:"); result,_:=strconv.Atoi(n); return result
}
func usernameFromHref(href string) string { m:=userPathRe.FindStringSubmatch(href); if len(m)==2{return strings.TrimSpace(m[1])}; return "" }
func textFromFirst(s *goquery.Selection,selectors ...string) string {
 for _,selector:=range selectors { value:=strings.TrimSpace(s.Find(selector).First().Text()); if value!="" { return value } }
 return ""
}
func handleForumRoutes(w http.ResponseWriter,r *http.Request,path string) {
 rest:=strings.Trim(strings.TrimPrefix(path,"forums"),"/"); var parts []string
 for _,p:=range strings.Split(rest,"/") { if p!="" { parts=append(parts,p) } }
 switch len(parts) { case 0: handleGetCategories(w,r); case 1: handleGetTopics(w,r,parts[0]); case 2: handleGetTopicPosts(w,r,parts[0],parts[1]); default: http.NotFound(w,r) }
}
func defaultCategories() []forumCategory {
 return []forumCategory{
  {ID:"1",Name:"Suggestions",Description:"Suggest new features for Scratch"},
  {ID:"2",Name:"Questions about Scratch",Description:"Ask questions about Scratch"},
  {ID:"3",Name:"Help with Scripts",Description:"Get help with coding and scripting"},
  {ID:"4",Name:"Bugs and Glitches",Description:"Report bugs and glitches"},
  {ID:"5",Name:"Show and Tell",Description:"Share your projects"},
  {ID:"6",Name:"Project Ideas",Description:"Share ideas for projects"},
  {ID:"7",Name:"Collaboration",Description:"Find people to work with"},
 }
}
func handleGetCategories(w http.ResponseWriter,r *http.Request) {
 categories,err:=scrapeCategories(r.Context()); if err!=nil { log.Printf("forum category scrape failed, using fallback categories: %v",err); categories=defaultCategories() }
 writeJSON(w,http.StatusOK,categories)
}
func scrapeCategories(ctx context.Context)([]forumCategory,error) {
 doc,err:=fetchHTML(ctx,scratchDiscuss+"/"); if err!=nil{return nil,err}
 categories:=make([]forumCategory,0,10); seen:=make(map[string]bool)
 doc.Find("a[href]").Each(func(_ int,link *goquery.Selection) {
  href,_:=link.Attr("href"); if strings.Contains(href,"/discuss/topic/"){return}
  m:=forumIDRe.FindStringSubmatch(href); if len(m)!=2||seen[m[1]]{return}
  name:=strings.TrimSpace(link.Text()); if name==""{return}; seen[m[1]]=true
  description:=""; if link.Parent().Length()>0 { description=strings.TrimSpace(link.Parent().Next().Text()) }
  item:=forumCategory{ID:m[1],Name:name,Description:description}
  row:=link.ParentsFiltered("tr").First()
  if row.Length()>0 { cells:=row.Find("td"); if cells.Length()>1{item.TopicCount=parseNumber(cells.Eq(1).Text())}; if cells.Length()>2{item.PostCount=parseNumber(cells.Eq(2).Text())} }
  categories=append(categories,item)
 })
 if len(categories)==0{return nil,fmt.Errorf("the forum index contained no category links")}
 return categories,nil
}
func handleGetTopics(w http.ResponseWriter,r *http.Request,categoryID string) {
 page:=requestedPage(r); result,err:=scrapeTopics(r.Context(),categoryID,page)
 if err!=nil { log.Printf("forum topics scrape failed for category %s page %d: %v",categoryID,page,err); writeJSON(w,http.StatusBadGateway,map[string]string{"error":"Could not load forum topics from Scratch."}); return }
 writeJSON(w,http.StatusOK,result)
}
func scrapeTopics(ctx context.Context,categoryID string,page int)(forumTopicsResponse,error) {
 target:=fmt.Sprintf("%s/%s/?page=%d",scratchDiscuss,url.PathEscape(categoryID),page)
 doc,err:=fetchHTML(ctx,target); if err!=nil{return forumTopicsResponse{},err}
 root:=doc.Find(".djangobb").First(); if root.Length()==0{root=doc.Selection}
 topics:=make([]forumTopic,0,30)
 root.Find("tr").Each(func(_ int,row *goquery.Selection) {
  titleLink:=row.Find("a[href*='/discuss/topic/']").First(); if titleLink.Length()==0{return}
  href,_:=titleLink.Attr("href"); m:=topicIDRe.FindStringSubmatch(href); if len(m)!=2{return}
  cells:=row.Find("td"); if cells.Length()<=1{return}
  title:=strings.TrimSpace(titleLink.Text()); if title==""{return}
  authorLink:=row.Find(".tclcon a[href*='/users/'], .byline a[href*='/users/']").First()
  if authorLink.Length()==0{authorLink=row.Find("a[href*='/users/']").First()}
  author:=""
  if authorLink.Length()>0{authorHref,_:=authorLink.Attr("href"); author=usernameFromHref(authorHref); if author==""{author=strings.TrimSpace(authorLink.Text())}}
  if author==""{
   byline:=row.Find(".byline, .tclcon").Text()
   if authorMatch:=regexp.MustCompile("(?i)\\bby\\s+([a-zA-Z0-9_.-]+)").FindStringSubmatch(byline);len(authorMatch)==2{author=authorMatch[1]}
  }
  replies,views:=0,0; if cells.Length()>1{replies=parseNumber(cells.Eq(1).Text())}; if cells.Length()>2{views=parseNumber(cells.Eq(2).Text())}
  lastPost:=""; if cells.Length()>3{lastPost=strings.TrimSpace(cells.Eq(3).Text())}
  if stamp,ok:=row.Find("time[datetime]").First().Attr("datetime");ok&&stamp!=""{lastPost=stamp}
  topics=append(topics,forumTopic{ID:m[1],Title:title,Author:author,PostCount:replies+1,ViewCount:views,DateCreated:lastPost,Category:categoryID})
 })
 if len(topics)==0{return forumTopicsResponse{},fmt.Errorf("no topic rows were found in the forum page")}
 pages:=totalPages(doc)
 return forumTopicsResponse{Topics:topics,Page:page,TotalPages:pages,HasMore:page<pages},nil
}
func handleGetTopicPosts(w http.ResponseWriter,r *http.Request,_ string,topicID string) {
 page:=requestedPage(r); detail,err:=scrapeTopic(r.Context(),topicID,page)
 if err!=nil{log.Printf("forum topic scrape failed for topic %s page %d: %v",topicID,page,err);writeJSON(w,http.StatusBadGateway,map[string]string{"error":"Could not load posts for this Scratch discussion."});return}
 writeJSON(w,http.StatusOK,detail)
}
func forumNodeText(node *xhtml.Node) string {
 if node == nil { return "" }
 if node.Type == xhtml.TextNode { return node.Data }
 var children strings.Builder
 for child := node.FirstChild; child != nil; child = child.NextSibling {
  children.WriteString(forumNodeText(child))
 }
 inner := children.String()
 if node.Type != xhtml.ElementNode { return inner }
 switch strings.ToLower(node.Data) {
 case "script", "style", "iframe", "object", "embed":
  return ""
 case "br":
  return "\n"
 case "strong", "b":
  return "[b]" + inner + "[/b]"
 case "em", "i":
  return "[i]" + inner + "[/i]"
 case "u":
  return "[u]" + inner + "[/u]"
 case "s", "del", "strike":
  return "[s]" + inner + "[/s]"
 case "sub":
  return "[sub]" + inner + "[/sub]"
 case "sup":
  return "[sup]" + inner + "[/sup]"
 case "blockquote":
  return "[quote]" + inner + "[/quote]\n"
 case "pre":
  return "[code]" + nodePlainText(node) + "[/code]\n"
 case "code":
  return "[code]" + inner + "[/code]"
 case "a":
  href := ""
  for _, attr := range node.Attr { if strings.EqualFold(attr.Key, "href") { href = strings.TrimSpace(attr.Val); break } }
  if href != "" { return "[url=" + href + "]" + inner + "[/url]" }
  return inner
 case "img":
  src := ""
  for _, attr := range node.Attr { if strings.EqualFold(attr.Key, "src") { src = strings.TrimSpace(attr.Val); break } }
  if src != "" { return "[img]" + src + "[/img]" }
  return ""
 case "ul":
  return "[list]\n" + inner + "[/list]\n"
 case "ol":
  return "[list=1]\n" + inner + "[/list]\n"
 case "li":
  return "[*]" + inner + "\n"
 case "p", "div":
  if strings.TrimSpace(inner) == "" { return "" }
  return inner + "\n"
 case "hr":
  return "[hr]\n"
 default:
  return inner
 }
}

func nodePlainText(node *xhtml.Node) string {
 if node == nil { return "" }
 if node.Type == xhtml.TextNode { return node.Data }
 var result strings.Builder
 for child := node.FirstChild; child != nil; child = child.NextSibling { result.WriteString(nodePlainText(child)) }
 return result.String()
}

func forumContentAsBBCode(body *goquery.Selection) string {
 if body == nil || body.Length() == 0 { return "" }
 var result strings.Builder
 for _, node := range body.Nodes { result.WriteString(forumNodeText(node)) }
 return strings.TrimSpace(result.String())
}

func scrapeTopic(ctx context.Context,topicID string,page int)(forumTopicDetail,error) {
 target:=fmt.Sprintf("%s/topic/%s/?page=%d",scratchDiscuss,url.PathEscape(topicID),page)
 doc,err:=fetchHTML(ctx,target);if err!=nil{return forumTopicDetail{},err}
 root:=doc.Find(".djangobb").First();if root.Length()==0{return forumTopicDetail{},fmt.Errorf("Scratch forum page did not contain the DjangoBB forum container")}
 title:=textFromFirst(root,"h3");posts:=make([]forumPost,0,20)
 root.Find("div.blockpost").Each(func(index int,rawPost *goquery.Selection) {
  body:=rawPost.Find("div.post_body_html").First();if body.Length()==0{body=rawPost.Find(".postmsg, .postbody, .post-content").First()}
  content:=forumContentAsBBCode(body);if content==""{return}
  authorLink:=rawPost.Find("dl dt a[href*='/users/']").First();if authorLink.Length()==0{authorLink=rawPost.Find("a[href*='/users/']").First()}
  author:="";if authorLink.Length()>0{href,_:=authorLink.Attr("href");author=usernameFromHref(href);if author==""{author=strings.TrimSpace(authorLink.Text())}}
  postID:=0;if rawID,ok:=rawPost.Attr("id");ok{if match:=postIDRe.FindStringSubmatch(rawID);len(match)==2{postID,_=strconv.Atoi(match[1])}}
  postNumber:=(page-1)*20+index+1;if number:=parseNumber(rawPost.Find("span.conr").First().Text());number>0{postNumber=number}
  date:=strings.TrimSpace(rawPost.Find("a[href]").First().Text());if stamp,ok:=rawPost.Find("time[datetime]").First().Attr("datetime");ok&&stamp!=""{date=stamp}
  posts=append(posts,forumPost{ID:postID,Author:author,Content:content,DateCreated:date,PostNumber:postNumber})
 })
 if len(posts)==0{return forumTopicDetail{},fmt.Errorf("no post_body_html elements were found on topic page")}
 pages:=totalPages(doc)
 return forumTopicDetail{ID:topicID,Title:title,Author:posts[0].Author,Posts:posts,Page:page,TotalPages:pages,HasMore:page<pages},nil
}
func handleProfileComments(w http.ResponseWriter,r *http.Request,username string) {
 username=strings.TrimSpace(username);if username==""{writeJSON(w,http.StatusBadRequest,map[string]string{"error":"A username is required."});return}
 page:=requestedPage(r);target:=fmt.Sprintf("%s/site-api/comments/user/%s/?page=%d",scratchSite,url.PathEscape(username),page)
 result,err:=scrapeProfileComments(r.Context(),target,page)
 if err!=nil{log.Printf("profile comments scrape failed for %s page %d: %v",username,page,err);writeJSON(w,http.StatusBadGateway,map[string]string{"error":"Could not load this user's public Scratch profile comments."});return}
 writeJSON(w,http.StatusOK,result)
}
func scrapeProfileComments(ctx context.Context,target string,page int)(profileCommentsResponse,error) {
 doc,err:=fetchHTML(ctx,target);if err!=nil{return profileCommentsResponse{},err}
 comments:=make([]profileComment,0,20)
 doc.Find(".comment").Each(func(_ int,item *goquery.Selection) {
  if item.ParentsFiltered(".comment").Length()>0||item.HasClass("removed"){return}
  content:=textFromFirst(item,".content",".comment-content");if content==""{return}
  nameLink:=item.Find(".name a[href*='/users/'], a.name[href*='/users/']").First();if nameLink.Length()==0{nameLink=item.Find("a[href*='/users/']").First()}
  author:="";if nameLink.Length()>0{href,_:=nameLink.Attr("href");author=usernameFromHref(href);if author==""{author=strings.TrimSpace(nameLink.Text())}}
  if author==""{author=strings.TrimSpace(item.Find(".name").First().Text())};if author==""{return}
  id:="";if value,ok:=item.Attr("data-comment-id");ok{id=value}
  if id==""{if value,ok:=item.Attr("id");ok{if m:=commentIDRe.FindStringSubmatch(value);len(m)==2{id=m[1]}}}
  if id==""{id=fmt.Sprintf("%s-%d",author,len(comments)+1)}
  date:="";if value,ok:=item.Find("time[datetime]").First().Attr("datetime");ok{date=value};if date==""{date=textFromFirst(item,".date",".time",".comment-date")}
  comments=append(comments,profileComment{ID:id,Author:author,Content:content,DateCreated:date})
 })
 pages:=totalPages(doc)
 return profileCommentsResponse{Comments:comments,Page:page,TotalPages:pages,HasMore:page<pages},nil
}
