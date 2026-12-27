// Word sets, one per learning day. Line format: word | picture | meaning | example (*word* marks the gap) | Traditional Chinese
// Saved progress is keyed on set ids and on the words themselves, so do not rename either.
const SETS = [
["face","My face",`hair||The soft threads that grow on your head|I wash my *hair* every two days.|頭髮
eyebrow||The line of hair above your eye|She lifted one *eyebrow* in surprise.|眉毛
ear||The part of your head that you hear with|Put the earbud in your left *ear*.|耳朵
cheek||The soft side of your face|My dad kissed me on the *cheek*.|臉頰
neck||The part between your head and your shoulders|My *neck* hurts from looking at my phone.|脖子
forehead||The flat part of your face above your eyes|He wiped the sweat off his *forehead*.|額頭
eye||The part of your face that you see with|Close one *eye* and look at the star.|眼睛
nose||The part of your face that you smell with|My *nose* is cold this morning.|鼻子
mouth||The part of your face that you eat and speak with|Do not talk with food in your *mouth*.|嘴巴
chin||The bottom part of your face, below your lips|He has a small cut on his *chin*.|下巴`],
["upper","My upper body",`shoulder||The part where your arm joins your body|I carry my bag on one *shoulder*.|肩膀
arm||The long part between your shoulder and your hand|She broke her *arm* playing basketball.|手臂
elbow||The part in the middle of your arm that bends|Take your *elbow* off the table.|手肘
wrist||The thin part between your arm and your hand|I wear a watch on my *wrist*.|手腕
finger||One of the long thin parts of your hand|I cut my *finger* on some paper.|手指
chest||The front of your body, below your neck|My heart beats fast in my *chest*.|胸部
stomach||The part of your body where food goes|My *stomach* is full after lunch.|胃、肚子
waist||The narrow middle part, where you wear a belt|These jeans are too big at the *waist*.|腰
hand||The part at the end of your arm that you hold things with|Raise your *hand* if you know the answer.|手
thumb||The short thick finger at the side of your hand|I type messages with my *thumb*.|拇指`],
["lower","My legs and feet",`hip||The side of your body where your leg begins|She stood with one hand on her *hip*.|臀部（側面）
thigh||The top part of your leg, above the knee|My *thigh* is sore after the run.|大腿
knee||The part in the middle of your leg that bends|He fell and hurt his *knee*.|膝蓋
ankle||The part between your foot and your leg|I twisted my *ankle* on the stairs.|腳踝
toe||One of the five small parts at the end of your foot|I hit my *toe* on the bed.|腳趾
skin||The outside cover of your whole body|Sunscreen protects your *skin*.|皮膚
leg||The long part of your body that you walk with|He can stand on one *leg*.|腿
shin||The front of your leg, below the knee|The ball hit me on the *shin*.|小腿前側
foot||The part at the end of your leg that you stand on|My left *foot* is bigger than my right one.|腳
heel||The back part of your foot|My new shoes hurt my *heel*.|腳跟`],
["feel","How I feel",`tired|🥱|You need rest or sleep|I am *tired* because I went to bed late.|疲倦的
sick|🤒|Not healthy or not feeling well|She stayed home because she was *sick*.|生病的
nervous|😬|A little worried or afraid before something|I feel *nervous* before a test.|緊張的
angry|😡|Having a strong bad feeling about something unfair|He was *angry* when his brother broke his phone.|生氣的
excited|🤩|Very happy because something good will happen|We are *excited* about the trip.|興奮的
sad|😢|Not happy|The end of the movie made me *sad*.|難過的
confused|😕|Not able to understand something|I was *confused* by the question.|困惑的
confident|😎|Sure that you can do something well|She is *confident* when she speaks in class.|有自信的
embarrassed|😳|Feeling shy or silly in front of other people|I was *embarrassed* when I forgot her name.|尷尬的
calm|😌|Relaxed, not worried or angry|Take a deep breath and stay *calm*.|平靜的`],
["ready","Getting ready",`toothbrush|🪥|A small brush for cleaning your teeth|I need a new *toothbrush*.|牙刷
soap|🧼|You use it with water to wash your body|Wash your hands with *soap*.|肥皂
mirror|🪞|Glass that you can see yourself in|She checked her hair in the *mirror*.|鏡子
shower|🚿|Water falls on you here while you wash|I take a *shower* after soccer.|淋浴
lotion|🧴|A cream that makes your skin soft|Put some *lotion* on your dry hands.|乳液
razor|🪒|A sharp tool for cutting hair off your skin|My brother shaves with a *razor*.|刮鬍刀
lipstick|💄|Color that people put on their lips|She wore red *lipstick* to the party.|口紅
bathtub|🛁|A big container you sit in to wash|The *bathtub* is full of warm water.|浴缸
sponge|🧽|A soft thing full of holes that holds water|Clean the sink with a *sponge*.|海綿
toilet|🚽|The seat in the bathroom that you flush|Please flush the *toilet*.|馬桶`],
["clothes","What I wear",`shirt|👕|You wear it on the top part of your body|He wore a white *shirt* to school.|襯衫、上衣
jeans|👖|Strong blue pants|My favorite *jeans* have a hole in them.|牛仔褲
dress|👗|One piece of clothing that covers the body and part of the legs|She bought a long blue *dress*.|洋裝、連身裙
socks|🧦|Soft clothes for your feet, worn inside shoes|I can never find two matching *socks*.|襪子
sneakers|👟|Comfortable shoes for sports or every day|I wear *sneakers* to gym class.|運動鞋
jacket|🧥|A short coat|Take a *jacket* because it is cold.|外套
cap|🧢|A soft hat with a flat part at the front|He wears his *cap* backwards.|鴨舌帽
scarf|🧣|A long cloth that keeps your neck warm|My grandmother made me a *scarf*.|圍巾
gloves|🧤|They cover your hands and fingers|I wear *gloves* when I ride in winter.|手套
backpack|🎒|A bag that you carry on your back|My *backpack* is full of books.|背包`],
["home","My home",`bed|🛏️|You sleep on it|I read in *bed* before I sleep.|床
door|🚪|You open it to go into a room|Please knock on my *door*.|門
window|🪟|Glass in a wall that lets in light|Open the *window* for some fresh air.|窗戶
chair|🪑|A seat for one person|Pull up a *chair* and sit with us.|椅子
sofa|🛋️|A long soft seat for two or more people|The cat sleeps on the *sofa*.|沙發
key|🔑|A small metal thing that opens a lock|I left my *key* at home.|鑰匙
clock|🕰️|It shows the time|The *clock* on the wall is five minutes slow.|時鐘
plant|🪴|A living thing with leaves and roots|Water the *plant* once a week.|植物
basket|🧺|A container for carrying or keeping things|Put your dirty clothes in the *basket*.|籃子
candle|🕯️|A stick of wax that burns and gives light|We lit a *candle* when the power went out.|蠟燭`],
["food","What I eat",`rice|🍚|Small white or brown grains that you cook|We eat *rice* with dinner.|米飯
noodles|🍜|Long thin pieces of food, often in soup|I had a hot bowl of *noodles*.|麵條
egg|🥚|A chicken lays it, and you can boil or fry it|I had a boiled *egg* for breakfast.|雞蛋
bread|🍞|Food made from flour and baked in an oven|Can you buy some *bread* on the way home?|麵包
chicken|🍗|Meat from a farm bird|We ordered fried *chicken*.|雞肉
broccoli|🥦|A green vegetable that looks like a small tree|My sister hates *broccoli*.|花椰菜（綠）
fruit|🍎|Sweet food such as apples and bananas|Eat some *fruit* after lunch.|水果
popcorn|🍿|A light snack that people eat at the movies|We shared a big box of *popcorn*.|爆米花
spicy|🌶️|Having a hot, strong taste|This curry is too *spicy* for me.|辣的
candy|🍬|Sweet food made with sugar|He keeps *candy* in his desk.|糖果`],
["school","At school",`notebook|📓|A book with empty pages for writing|Write the new words in your *notebook*.|筆記本
pencil|✏️|You write or draw with it and can erase the marks|Can I borrow a *pencil*?|鉛筆
ruler|📏|A straight tool for measuring and drawing lines|Use a *ruler* to draw the line.|尺
scissors|✂️|A tool with two blades for cutting paper|Cut the picture out with *scissors*.|剪刀
teacher|🧑‍🏫|A person who helps you learn at school|Our *teacher* gave us extra time.|老師
homework|📝|School work that you do at home|I finished my *homework* before dinner.|功課、作業
library|📚|A place where you can read and borrow books|We study in the *library* after class.|圖書館
science|🔬|The study of nature and how things work|We did an experiment in *science* today.|科學
classmate|👥|Someone who is in the same class as you|I did the project with a *classmate*.|同班同學
grade|💯|The letter or number that shows how well you did|She got a good *grade* in math.|成績`],
["phone","Phone and online",`screen|📱|The flat part of a phone where you see pictures and words|I dropped my phone and cracked the *screen*.|螢幕
charger|🔌|You use it to put power back in your phone|Can I borrow your *charger*?|充電器
battery|🔋|It keeps power inside your phone|My *battery* is almost dead.|電池
password|🔒|A secret word that opens your account|Never share your *password* online.|密碼
message|💬|Words that you send to someone|Send me a *message* when you get home.|訊息
camera|📷|You take photos with it|Smile and look at the *camera*.|相機
headphones|🎧|You wear them on your ears to hear music|I study with my *headphones* on.|耳機（頭戴式）
laptop|💻|A computer that you can carry|She does her homework on a *laptop*.|筆記型電腦
search|🔍|To look for something|You can *search* for the answer online.|搜尋
notification|🔔|A sound or note that tells you something is new|I got a *notification* from the group chat.|通知`],
["people","Friends and family",`family|👪|Your parents, brothers, sisters and other relatives|My *family* eats together on Sundays.|家人
baby|👶|A very young child|The *baby* is sleeping, so be quiet.|嬰兒
grandmother|👵|The mother of your mother or father|My *grandmother* tells great stories.|祖母、外婆
grandfather|👴|The father of your mother or father|My *grandfather* taught me to fish.|祖父、外公
friend|🤝|A person you like and enjoy being with|My best *friend* lives near me.|朋友
party|🎉|People meet, eat and have fun there|Are you coming to the *party* on Friday?|派對
gift|🎁|Something that you give to someone|I bought a *gift* for my mom.|禮物
secret|🤫|Something that you do not tell other people|Can you keep a *secret*?|祕密
laugh|😂|To make a happy sound when something is funny|His jokes always make me *laugh*.|笑
argue|🗯️|To speak angrily because you do not agree|My brother and I *argue* about the TV.|爭吵`],
["hobby","Sports and hobbies",`soccer|⚽|A sport where two teams kick a ball|We play *soccer* after school.|足球
basketball|🏀|A sport where you throw a ball through a high ring|He is tall and plays *basketball*.|籃球
swim|🏊|To move through water using your body|I learned to *swim* when I was six.|游泳
bicycle|🚲|You ride it by pushing with your feet, and it has two wheels|I ride my *bicycle* to school.|腳踏車
skateboard|🛹|A short board with four wheels that you stand on|She does tricks on her *skateboard*.|滑板
guitar|🎸|A musical instrument with strings|He is learning a song on the *guitar*.|吉他
paint|🎨|To make a picture with colors and a brush|I like to *paint* the sea.|畫畫（用顏料）
dance|💃|To move your body to music|We made a video of our *dance*.|跳舞
medal|🏅|A round metal prize for winning|She won a gold *medal* in the race.|獎牌
chess|♟️|A quiet board game with kings and queens|My uncle beats me at *chess* every time.|西洋棋`],
["travel","Getting around",`bus|🚌|A big vehicle that carries many people on the road|I take the *bus* to school.|公車、巴士
train|🚆|A long vehicle that runs on rails|The *train* leaves at eight.|火車
airplane|✈️|A vehicle that flies|The *airplane* landed on time.|飛機
taxi|🚕|A car with a driver that you pay for|We took a *taxi* because it was late.|計程車
map|🗺️|A drawing that shows where places are|Look at the *map* on your phone.|地圖
ticket|🎫|A piece of paper or a code that lets you travel or enter|I bought my *ticket* online.|票
bridge|🌉|People cross a river or a road on it|We walked across the *bridge*.|橋
luggage|🧳|Bags and suitcases for a trip|My *luggage* is too heavy.|行李
station|🚉|The place where trains stop|Meet me at the *station*.|車站
seat|💺|A place where you can sit|Is this *seat* free?|座位`],
["outside","Weather and outdoors",`sunny|☀️|Bright because there are few clouds|It is *sunny*, so wear a hat.|晴朗的
cloud|☁️|A white or gray shape in the sky|There is one big *cloud* over the hill.|雲
rain|🌧️|Water that falls from the sky|I walked home in the *rain*.|雨
storm|⛈️|Very bad weather with strong wind and rain|The *storm* kept me awake last night.|暴風雨
snow|❄️|Soft white ice that falls from the sky|The *snow* covered all the cars.|雪
wind|💨|Air that moves|The *wind* blew my hat away.|風
umbrella|☂️|You hold it over your head to stay dry|Take an *umbrella* with you today.|雨傘
beach|🏖️|The sand next to the sea|We played volleyball on the *beach*.|海灘
mountain|⛰️|Very high land, bigger than a hill|They climbed the *mountain* in one day.|山
rainbow|🌈|A curve of many colors in the sky after rain|Look, there is a *rainbow* over the school!|彩虹`]
].map(([id, name, text]) => ({ id, name, words: text.split("\n").map(l => { const [w, pic, mean, eg, zh] = l.split("|"); return { w, pic, mean, eg, zh, set: id }; }) }));
