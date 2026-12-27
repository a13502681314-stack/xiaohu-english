# -*- coding: utf-8 -*-
"""
生成《三年级英语上册（人教PEP版 2024审核）》完整 6 个官方单元 + 开箱精选实测单元 + 高阶多音节长词挑战单元。
所有输出写入 D:\\xxs\\data\\units\\*.json，遵循统一 Schema-Driven Unit Deck 协议。
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UNITS_DIR = ROOT / "data" / "units"


UNITS = [
    {
        "unitId": "starter-showcase",
        "order": 0,
        "badge": "精选实测",
        "title": "Starter · 短长词精选实测营",
        "subtitle": "覆盖 O-N-E-one-一 等短词与 elephant / afternoon 多音节长词",
        "theme": "#2563EB",
        "words": [
            {"word": "one", "ipa": "/wʌn/", "syllables": ["one"], "meaningSpeak": "一", "meaningFull": "一（数字 1）", "page": "p. 65", "example": "One more cut for the dog.", "exampleCn": "再切一块给小狗。"},
            {"word": "two", "ipa": "/tuː/", "syllables": ["two"], "meaningSpeak": "二", "meaningFull": "二（数字 2）", "page": "p. 65", "example": "How many apples? Two.", "exampleCn": "几个苹果？两个。"},
            {"word": "three", "ipa": "/θriː/", "syllables": ["three"], "meaningSpeak": "三", "meaningFull": "三（数字 3）", "page": "p. 65", "example": "One, two, three! Jump!", "exampleCn": "一、二、三！跳！"},
            {"word": "cat", "ipa": "/kæt/", "syllables": ["cat"], "meaningSpeak": "猫", "meaningFull": "猫", "page": "p. 28", "example": "Yes, I do. I have a cat.", "exampleCn": "是的，我有一只猫。"},
            {"word": "dog", "ipa": "/dɒɡ/", "syllables": ["dog"], "meaningSpeak": "狗", "meaningFull": "狗", "page": "p. 28", "example": "I like your dog.", "exampleCn": "我喜欢你的小狗。"},
            {"word": "apple", "ipa": "/ˈæpl/", "syllables": ["ap", "ple"], "meaningSpeak": "苹果", "meaningFull": "苹果", "page": "p. 40", "example": "Mike, do you like apples?", "exampleCn": "迈克，你喜欢苹果吗？"},
            {"word": "rabbit", "ipa": "/ˈræbɪt/", "syllables": ["rab", "bit"], "meaningSpeak": "兔子", "meaningFull": "兔", "page": "p. 29", "example": "Hop, hop, hop like a rabbit!", "exampleCn": "像小兔子一样跳一跳！"},
            {"word": "elephant", "ipa": "/ˈelɪfənt/", "syllables": ["el", "e", "phant"], "meaningSpeak": "大象", "meaningFull": "大象（8字母三音节长词）", "page": "p. 32", "example": "The elephant is big!", "exampleCn": "这头大象真大！"},
            {"word": "afternoon", "ipa": "/ˌɑːftəˈnuːn/", "syllables": ["af", "ter", "noon"], "meaningSpeak": "下午", "meaningFull": "下午（9字母三音节拓展长词）", "page": "拓展", "example": "Good afternoon, Miss White!", "exampleCn": "下午好，怀特老师！"},
            {"word": "grandfather", "ipa": "/ˈɡrænfɑːðə(r)/", "syllables": ["grand", "fa", "ther"], "meaningSpeak": "爷爷", "meaningFull": "（外）祖父；爷爷；外公（11字母长词）", "page": "p. 17", "example": "This is my grandfather.", "exampleCn": "这是我的爷爷。"}
        ]
    },
    {
        "unitId": "pep3a-unit1",
        "order": 1,
        "badge": "Unit 1",
        "title": "Making friends · 交朋友",
        "subtitle": "身体部位与友好交往核心词汇（教材 p. 4–9）",
        "theme": "#0D9488",
        "words": [
            {"word": "name", "ipa": "/neɪm/", "syllables": ["name"], "meaningSpeak": "名字", "meaningFull": "名字", "page": "p. 4", "example": "Hi! My name is Wu Binbin.", "exampleCn": "嗨！我叫吴斌斌。"},
            {"word": "nice", "ipa": "/naɪs/", "syllables": ["nice"], "meaningSpeak": "友好", "meaningFull": "令人愉快的；友好的", "page": "p. 4", "example": "Nice to meet you.", "exampleCn": "见到你很高兴。"},
            {"word": "ear", "ipa": "/ɪə(r)/", "syllables": ["ear"], "meaningSpeak": "耳朵", "meaningFull": "耳朵", "page": "p. 5", "example": "Point to your ear. Listen!", "exampleCn": "指指你的耳朵。倾听！"},
            {"word": "hand", "ipa": "/hænd/", "syllables": ["hand"], "meaningSpeak": "手", "meaningFull": "手", "page": "p. 5", "example": "Wave your hand. Hello!", "exampleCn": "挥挥你的手。你好！"},
            {"word": "eye", "ipa": "/aɪ/", "syllables": ["eye"], "meaningSpeak": "眼睛", "meaningFull": "眼睛", "page": "p. 5", "example": "Look into my eyes. Hi!", "exampleCn": "看着我的眼睛。嗨！"},
            {"word": "mouth", "ipa": "/maʊθ/", "syllables": ["mouth"], "meaningSpeak": "嘴", "meaningFull": "嘴", "page": "p. 5", "example": "Point to your mouth. Smile!", "exampleCn": "指指你的嘴。微笑！"},
            {"word": "arm", "ipa": "/ɑːm/", "syllables": ["arm"], "meaningSpeak": "胳膊", "meaningFull": "胳膊", "page": "p. 5", "example": "Wave your arm. Bye!", "exampleCn": "挥挥你的胳膊。再见！"},
            {"word": "can", "ipa": "/kæn/", "syllables": ["can"], "meaningSpeak": "可以", "meaningFull": "可以；能够", "page": "p. 7", "example": "Hey, Sarah! We can share.", "exampleCn": "嘿，萨拉！我们可以分享。"},
            {"word": "share", "ipa": "/ʃeə(r)/", "syllables": ["share"], "meaningSpeak": "分享", "meaningFull": "分享", "page": "p. 7", "example": "We can share.", "exampleCn": "我们可以分享。"},
            {"word": "smile", "ipa": "/smaɪl/", "syllables": ["smile"], "meaningSpeak": "微笑", "meaningFull": "微笑；笑", "page": "p. 8", "example": "I smile.", "exampleCn": "我微笑。"},
            {"word": "listen", "ipa": "/ˈlɪsn/", "syllables": ["lis", "ten"], "meaningSpeak": "倾听", "meaningFull": "听；倾听", "page": "p. 8", "example": "I listen with care.", "exampleCn": "我用心倾听。"},
            {"word": "help", "ipa": "/help/", "syllables": ["help"], "meaningSpeak": "帮助", "meaningFull": "帮助", "page": "p. 8", "example": "I help my friends.", "exampleCn": "我帮助我的朋友。"},
            {"word": "say", "ipa": "/seɪ/", "syllables": ["say"], "meaningSpeak": "说", "meaningFull": "说；讲", "page": "p. 9", "example": "I say \"Hi!\" and \"Goodbye!\"", "exampleCn": "我说“嗨！”和“再见！”"},
            {"word": "friend", "ipa": "/frend/", "syllables": ["friend"], "meaningSpeak": "朋友", "meaningFull": "朋友", "page": "p. 9", "example": "I am nice to my friends.", "exampleCn": "我对我的朋友们很好。"},
            {"word": "good", "ipa": "/ɡʊd/", "syllables": ["good"], "meaningSpeak": "好的", "meaningFull": "好的", "page": "p. 9", "example": "Am I a good friend?", "exampleCn": "我是一个好朋友吗？"}
        ]
    },
    {
        "unitId": "pep3a-unit2",
        "order": 2,
        "badge": "Unit 2",
        "title": "Different families · 不同的家庭",
        "subtitle": "家庭成员与大小特征词汇（教材 p. 16–21）",
        "theme": "#D97706",
        "words": [
            {"word": "mum", "ipa": "/mʌm/", "syllables": ["mum"], "meaningSpeak": "妈妈", "meaningFull": "（口语）妈妈", "page": "p. 16", "example": "Mum! Dad! This is my friend.", "exampleCn": "妈妈！爸爸！这是我的朋友。"},
            {"word": "dad", "ipa": "/dæd/", "syllables": ["dad"], "meaningSpeak": "爸爸", "meaningFull": "（口语）爸爸；爹爹", "page": "p. 16", "example": "Hi, Dad!", "exampleCn": "嗨，爸爸！"},
            {"word": "grandma", "ipa": "/ˈɡrænmɑː/", "syllables": ["grand", "ma"], "meaningSpeak": "奶奶", "meaningFull": "奶奶；姥姥", "page": "p. 16", "example": "This is my grandma.", "exampleCn": "这是我的奶奶。"},
            {"word": "grandpa", "ipa": "/ˈɡrænpɑː/", "syllables": ["grand", "pa"], "meaningSpeak": "爷爷", "meaningFull": "爷爷；姥爷", "page": "p. 16", "example": "This is my grandpa.", "exampleCn": "这是我的爷爷。"},
            {"word": "grandfather", "ipa": "/ˈɡrænfɑːðə(r)/", "syllables": ["grand", "fa", "ther"], "meaningSpeak": "爷爷", "meaningFull": "（外）祖父；爷爷；姥爷；外公", "page": "p. 17", "example": "This is my grandfather.", "exampleCn": "这是我的（外）祖父。"},
            {"word": "grandmother", "ipa": "/ˈɡrænmʌðə(r)/", "syllables": ["grand", "mo", "ther"], "meaningSpeak": "奶奶", "meaningFull": "（外）祖母；奶奶；姥姥；外婆", "page": "p. 17", "example": "This is my grandmother.", "exampleCn": "这是我的（外）祖母。"},
            {"word": "mother", "ipa": "/ˈmʌðə(r)/", "syllables": ["mo", "ther"], "meaningSpeak": "母亲", "meaningFull": "母亲；妈妈", "page": "p. 17", "example": "This is my mother.", "exampleCn": "这是我的母亲。"},
            {"word": "father", "ipa": "/ˈfɑːðə(r)/", "syllables": ["fa", "ther"], "meaningSpeak": "父亲", "meaningFull": "父亲；爸爸", "page": "p. 17", "example": "This is my father.", "exampleCn": "这是我的父亲。"},
            {"word": "me", "ipa": "/miː/", "syllables": ["me"], "meaningSpeak": "我", "meaningFull": "我（宾格）", "page": "p. 17", "example": "And this is me!", "exampleCn": "这是我！"},
            {"word": "sister", "ipa": "/ˈsɪstə(r)/", "syllables": ["sis", "ter"], "meaningSpeak": "姐妹", "meaningFull": "姐；妹", "page": "p. 17", "example": "This is my sister.", "exampleCn": "这是我的妹妹。"},
            {"word": "family", "ipa": "/ˈfæməli/", "syllables": ["fam", "i", "ly"], "meaningSpeak": "家庭", "meaningFull": "家；家庭", "page": "p. 17", "example": "Look! This is my family.", "exampleCn": "看！这是我的家庭。"},
            {"word": "have", "ipa": "/hæv/", "syllables": ["have"], "meaningSpeak": "有", "meaningFull": "有", "page": "p. 19", "example": "You have a big family.", "exampleCn": "你有一个大家庭。"},
            {"word": "big", "ipa": "/bɪɡ/", "syllables": ["big"], "meaningSpeak": "大的", "meaningFull": "大的", "page": "p. 19", "example": "I have a big family.", "exampleCn": "我有一个大家庭。"},
            {"word": "cousin", "ipa": "/ˈkʌzn/", "syllables": ["cou", "sin"], "meaningSpeak": "表兄弟", "meaningFull": "堂（表）兄弟；堂（表）姐妹", "page": "p. 19", "example": "No, it's my cousin.", "exampleCn": "不，这是我的堂妹。"},
            {"word": "brother", "ipa": "/ˈbrʌðə(r)/", "syllables": ["bro", "ther"], "meaningSpeak": "兄弟", "meaningFull": "哥；弟", "page": "p. 19", "example": "Is that your brother?", "exampleCn": "那是你弟弟吗？"},
            {"word": "baby", "ipa": "/ˈbeɪbi/", "syllables": ["ba", "by"], "meaningSpeak": "婴儿", "meaningFull": "婴儿", "page": "p. 20", "example": "I have a baby sister.", "exampleCn": "我有一个小妹妹。"},
            {"word": "uncle", "ipa": "/ˈʌŋkl/", "syllables": ["un", "cle"], "meaningSpeak": "叔叔", "meaningFull": "伯父；叔父；舅父；姑父；姨父", "page": "p. 20", "example": "I have an uncle.", "exampleCn": "我有一位叔叔。"},
            {"word": "aunt", "ipa": "/ɑːnt/", "syllables": ["aunt"], "meaningSpeak": "阿姨", "meaningFull": "伯母；婶母；舅母；姑母；姨母", "page": "p. 20", "example": "I have an aunt.", "exampleCn": "我有一位姑姑。"},
            {"word": "small", "ipa": "/smɔːl/", "syllables": ["small"], "meaningSpeak": "小的", "meaningFull": "小的", "page": "p. 21", "example": "Some families are small.", "exampleCn": "有些家庭很小。"}
        ]
    },
    {
        "unitId": "pep3a-unit3",
        "order": 3,
        "badge": "Unit 3",
        "title": "Our animal friends · 动物朋友",
        "subtitle": "宠物与动物园野生动物词汇（教材 p. 28–33）",
        "theme": "#16A34A",
        "words": [
            {"word": "like", "ipa": "/laɪk/", "syllables": ["like"], "meaningSpeak": "喜欢", "meaningFull": "喜欢", "page": "p. 28", "example": "I like your dog.", "exampleCn": "我喜欢你的狗。"},
            {"word": "dog", "ipa": "/dɒɡ/", "syllables": ["dog"], "meaningSpeak": "狗", "meaningFull": "狗", "page": "p. 28", "example": "Run, run, run like a dog.", "exampleCn": "像小狗一样奔跑。"},
            {"word": "pet", "ipa": "/pet/", "syllables": ["pet"], "meaningSpeak": "宠物", "meaningFull": "宠物", "page": "p. 28", "example": "Do you have a pet?", "exampleCn": "你有宠物吗？"},
            {"word": "cat", "ipa": "/kæt/", "syllables": ["cat"], "meaningSpeak": "猫", "meaningFull": "猫", "page": "p. 28", "example": "Sleep, sleep, sleep like a cat.", "exampleCn": "像小猫一样睡觉。"},
            {"word": "fish", "ipa": "/fɪʃ/", "syllables": ["fish"], "meaningSpeak": "鱼", "meaningFull": "鱼；鱼肉", "page": "p. 29", "example": "Swim, swim, swim like a fish.", "exampleCn": "像小鱼一样游泳。"},
            {"word": "bird", "ipa": "/bɜːd/", "syllables": ["bird"], "meaningSpeak": "鸟", "meaningFull": "鸟", "page": "p. 29", "example": "Sing, sing, sing like a bird.", "exampleCn": "像小鸟一样唱歌。"},
            {"word": "rabbit", "ipa": "/ˈræbɪt/", "syllables": ["rab", "bit"], "meaningSpeak": "兔子", "meaningFull": "兔", "page": "p. 29", "example": "Hop, hop, hop like a rabbit.", "exampleCn": "像兔子一样蹦跳。"},
            {"word": "go", "ipa": "/ɡəʊ/", "syllables": ["go"], "meaningSpeak": "去", "meaningFull": "去；走", "page": "p. 31", "example": "Let's go to the zoo!", "exampleCn": "我们一起去动物园吧！"},
            {"word": "zoo", "ipa": "/zuː/", "syllables": ["zoo"], "meaningSpeak": "动物园", "meaningFull": "动物园", "page": "p. 31", "example": "Let's go to the zoo!", "exampleCn": "我们去动物园吧！"},
            {"word": "fox", "ipa": "/fɒks/", "syllables": ["fox"], "meaningSpeak": "狐狸", "meaningFull": "狐狸", "page": "p. 31", "example": "It's a fox.", "exampleCn": "这是一只狐狸。"},
            {"word": "Miss", "ipa": "/mɪs/", "syllables": ["Miss"], "meaningSpeak": "老师", "meaningFull": "（学生对女教师的称呼）老师；女士", "page": "p. 31", "example": "Miss White, what's that?", "exampleCn": "怀特老师，那是什么？"},
            {"word": "panda", "ipa": "/ˈpændə/", "syllables": ["pan", "da"], "meaningSpeak": "大熊猫", "meaningFull": "大熊猫", "page": "p. 31", "example": "Look! It's a panda.", "exampleCn": "看！是一只大熊猫。"},
            {"word": "red panda", "ipa": "/ˌred ˈpændə/", "syllables": ["red", "pan", "da"], "meaningSpeak": "小熊猫", "meaningFull": "小熊猫", "page": "p. 31", "example": "It's a red panda. It's cute!", "exampleCn": "这是一只小熊猫。真可爱！"},
            {"word": "cute", "ipa": "/kjuːt/", "syllables": ["cute"], "meaningSpeak": "可爱的", "meaningFull": "可爱的", "page": "p. 31", "example": "It's cute!", "exampleCn": "它真可爱！"},
            {"word": "monkey", "ipa": "/ˈmʌŋki/", "syllables": ["mon", "key"], "meaningSpeak": "猴子", "meaningFull": "猴子", "page": "p. 32", "example": "It's a monkey.", "exampleCn": "这是一只猴子。"},
            {"word": "tiger", "ipa": "/ˈtaɪɡə(r)/", "syllables": ["ti", "ger"], "meaningSpeak": "老虎", "meaningFull": "老虎", "page": "p. 32", "example": "It's a tiger.", "exampleCn": "这是一只老虎。"},
            {"word": "elephant", "ipa": "/ˈelɪfənt/", "syllables": ["el", "e", "phant"], "meaningSpeak": "大象", "meaningFull": "大象", "page": "p. 32", "example": "The elephant is big!", "exampleCn": "大象很大！"},
            {"word": "lion", "ipa": "/ˈlaɪən/", "syllables": ["li", "on"], "meaningSpeak": "狮子", "meaningFull": "狮；狮子", "page": "p. 32", "example": "The lion is fast!", "exampleCn": "狮子跑得快！"},
            {"word": "animal", "ipa": "/ˈænɪml/", "syllables": ["an", "i", "mal"], "meaningSpeak": "动物", "meaningFull": "动物", "page": "p. 33", "example": "Amazing animals!", "exampleCn": "神奇的动物们！"},
            {"word": "giraffe", "ipa": "/dʒəˈrɑːf/", "syllables": ["gi", "raffe"], "meaningSpeak": "长颈鹿", "meaningFull": "长颈鹿", "page": "p. 33", "example": "The giraffe is tall!", "exampleCn": "长颈鹿真高！"},
            {"word": "tall", "ipa": "/tɔːl/", "syllables": ["tall"], "meaningSpeak": "高的", "meaningFull": "高的", "page": "p. 33", "example": "The giraffe is tall.", "exampleCn": "长颈鹿很高。"},
            {"word": "fast", "ipa": "/fɑːst/", "syllables": ["fast"], "meaningSpeak": "快的", "meaningFull": "快的", "page": "p. 33", "example": "The lion is fast.", "exampleCn": "狮子很快。"}
        ]
    },
    {
        "unitId": "pep3a-unit4",
        "order": 4,
        "badge": "Unit 4",
        "title": "Plants around us · 身边的植物",
        "subtitle": "水果、农场与植物生长词汇（教材 p. 40–45）",
        "theme": "#65A30D",
        "words": [
            {"word": "apple", "ipa": "/ˈæpl/", "syllables": ["ap", "ple"], "meaningSpeak": "苹果", "meaningFull": "苹果", "page": "p. 40", "example": "Mike, do you like apples?", "exampleCn": "迈克，你喜欢苹果吗？"},
            {"word": "banana", "ipa": "/bəˈnɑːnə/", "syllables": ["ba", "na", "na"], "meaningSpeak": "香蕉", "meaningFull": "香蕉", "page": "p. 40", "example": "Do you like bananas?", "exampleCn": "你喜欢香蕉吗？"},
            {"word": "farm", "ipa": "/fɑːm/", "syllables": ["farm"], "meaningSpeak": "农场", "meaningFull": "农场", "page": "p. 40", "example": "Do you like the farm?", "exampleCn": "你们喜欢农场吗？"},
            {"word": "air", "ipa": "/eə(r)/", "syllables": ["air"], "meaningSpeak": "空气", "meaningFull": "空气", "page": "p. 40", "example": "I like the fresh air.", "exampleCn": "我喜欢新鲜的空气。"},
            {"word": "orange", "ipa": "/ˈɒrɪndʒ/", "syllables": ["or", "ange"], "meaningSpeak": "橙子", "meaningFull": "橙子；柑橘", "page": "p. 41", "example": "Do you like oranges?", "exampleCn": "你喜欢橙子吗？"},
            {"word": "grape", "ipa": "/ɡreɪp/", "syllables": ["grape"], "meaningSpeak": "葡萄", "meaningFull": "葡萄", "page": "p. 41", "example": "I like grapes.", "exampleCn": "我喜欢葡萄。"},
            {"word": "school", "ipa": "/skuːl/", "syllables": ["school"], "meaningSpeak": "学校", "meaningFull": "学校", "page": "p. 43", "example": "The school gardens need help.", "exampleCn": "学校花园需要帮助。"},
            {"word": "garden", "ipa": "/ˈɡɑːdn/", "syllables": ["gar", "den"], "meaningSpeak": "花园", "meaningFull": "花园", "page": "p. 43", "example": "We love our school garden.", "exampleCn": "我们喜爱学校花园。"},
            {"word": "need", "ipa": "/niːd/", "syllables": ["need"], "meaningSpeak": "需要", "meaningFull": "需要", "page": "p. 43", "example": "Plants need air, water and sun.", "exampleCn": "植物需要空气、水和阳光。"},
            {"word": "water", "ipa": "/ˈwɔːtə(r)/", "syllables": ["wa", "ter"], "meaningSpeak": "水", "meaningFull": "水；给……浇水", "page": "p. 43", "example": "We can water the flowers.", "exampleCn": "我们可以给花浇水。"},
            {"word": "flower", "ipa": "/ˈflaʊə(r)/", "syllables": ["flow", "er"], "meaningSpeak": "花朵", "meaningFull": "花；花朵", "page": "p. 43", "example": "We can water the flowers.", "exampleCn": "我们可以给花朵浇水。"},
            {"word": "grass", "ipa": "/ɡrɑːs/", "syllables": ["grass"], "meaningSpeak": "草地", "meaningFull": "草；草地", "page": "p. 43", "example": "We can water the grass.", "exampleCn": "我们可以给草地浇水。"},
            {"word": "plant", "ipa": "/plɑːnt/", "syllables": ["plant"], "meaningSpeak": "植物", "meaningFull": "种植；植物", "page": "p. 43", "example": "We can plant new trees.", "exampleCn": "我们可以新种些树。"},
            {"word": "new", "ipa": "/njuː/", "syllables": ["new"], "meaningSpeak": "新的", "meaningFull": "新的", "page": "p. 43", "example": "We can plant new trees.", "exampleCn": "我们可以种新树。"},
            {"word": "tree", "ipa": "/triː/", "syllables": ["tree"], "meaningSpeak": "树", "meaningFull": "树", "page": "p. 43", "example": "Apple trees need air, water and sun.", "exampleCn": "苹果树需要空气、水和阳光。"},
            {"word": "sun", "ipa": "/sʌn/", "syllables": ["sun"], "meaningSpeak": "太阳", "meaningFull": "阳光；太阳", "page": "p. 44", "example": "Plants need air, water and sun.", "exampleCn": "植物需要空气、水和太阳。"},
            {"word": "give", "ipa": "/ɡɪv/", "syllables": ["give"], "meaningSpeak": "给", "meaningFull": "给；提供", "page": "p. 45", "example": "Plants can give us many things.", "exampleCn": "植物能给我们很多东西。"},
            {"word": "them", "ipa": "/ðem/", "syllables": ["them"], "meaningSpeak": "它们", "meaningFull": "它们；他们；她们", "page": "p. 45", "example": "We can help them grow.", "exampleCn": "我们可以帮助它们生长。"}
        ]
    },
    {
        "unitId": "pep3a-unit5",
        "order": 5,
        "badge": "Unit 5",
        "title": "The colourful world · 多彩的世界",
        "subtitle": "缤纷色彩与绘画表达词汇（教材 p. 52–56）",
        "theme": "#9333EA",
        "words": [
            {"word": "colour", "ipa": "/ˈkʌlə(r)/", "syllables": ["col", "our"], "meaningSpeak": "颜色", "meaningFull": "颜色", "page": "p. 52", "example": "What colour is it?", "exampleCn": "它是什么颜色？"},
            {"word": "orange", "ipa": "/ˈɒrɪndʒ/", "syllables": ["or", "ange"], "meaningSpeak": "橙色", "meaningFull": "橙红色；橙红色的", "page": "p. 52", "example": "It's orange.", "exampleCn": "它是橙红色的。"},
            {"word": "green", "ipa": "/ɡriːn/", "syllables": ["green"], "meaningSpeak": "绿色", "meaningFull": "绿色；绿色的", "page": "p. 52", "example": "It's green. Green can say \"Go!\"", "exampleCn": "它是绿色的。绿色表示“通行！”"},
            {"word": "red", "ipa": "/red/", "syllables": ["red"], "meaningSpeak": "红色", "meaningFull": "红色；红色的", "page": "p. 52", "example": "Red can say \"No!\"", "exampleCn": "红色可以表示“禁止！”"},
            {"word": "blue", "ipa": "/bluː/", "syllables": ["blue"], "meaningSpeak": "蓝色", "meaningFull": "蓝色；蓝色的", "page": "p. 52", "example": "Blue can say \"Use again!\"", "exampleCn": "蓝色表示“可回收再利用！”"},
            {"word": "make", "ipa": "/meɪk/", "syllables": ["make"], "meaningSpeak": "做", "meaningFull": "使出现；做", "page": "p. 52", "example": "Red and blue make purple.", "exampleCn": "红色加蓝色变成紫色。"},
            {"word": "purple", "ipa": "/ˈpɜːpl/", "syllables": ["pur", "ple"], "meaningSpeak": "紫色", "meaningFull": "紫色；紫色的", "page": "p. 52", "example": "Red and blue make purple.", "exampleCn": "红加蓝变成紫色。"},
            {"word": "brown", "ipa": "/braʊn/", "syllables": ["brown"], "meaningSpeak": "棕色", "meaningFull": "棕色；棕色的", "page": "p. 53", "example": "I see a brown bear.", "exampleCn": "我看见一只棕熊。"},
            {"word": "bear", "ipa": "/beə(r)/", "syllables": ["bear"], "meaningSpeak": "熊", "meaningFull": "熊", "page": "p. 53", "example": "A brown bear.", "exampleCn": "一只棕熊。"},
            {"word": "yellow", "ipa": "/ˈjeləʊ/", "syllables": ["yel", "low"], "meaningSpeak": "黄色", "meaningFull": "黄色；黄色的", "page": "p. 53", "example": "Yellow can say \"Be careful!\"", "exampleCn": "黄色可以表示“小心！”"},
            {"word": "duck", "ipa": "/dʌk/", "syllables": ["duck"], "meaningSpeak": "鸭子", "meaningFull": "鸭", "page": "p. 53", "example": "A yellow duck.", "exampleCn": "一只黄鸭子。"},
            {"word": "sea", "ipa": "/siː/", "syllables": ["sea"], "meaningSpeak": "海洋", "meaningFull": "海；海洋", "page": "p. 53", "example": "Blue sea!", "exampleCn": "蔚蓝的大海！"},
            {"word": "some", "ipa": "/sʌm/", "syllables": ["some"], "meaningSpeak": "一些", "meaningFull": "一些", "page": "p. 55", "example": "Let's draw some purple birds.", "exampleCn": "我们一起画一些紫色的鸟吧。"},
            {"word": "pink", "ipa": "/pɪŋk/", "syllables": ["pink"], "meaningSpeak": "粉色", "meaningFull": "粉色；粉色的", "page": "p. 55", "example": "I like red and pink.", "exampleCn": "我喜欢红色和粉色。"},
            {"word": "draw", "ipa": "/drɔː/", "syllables": ["draw"], "meaningSpeak": "画画", "meaningFull": "画", "page": "p. 55", "example": "Let's draw some red flowers.", "exampleCn": "我们画一些红花吧。"},
            {"word": "white", "ipa": "/waɪt/", "syllables": ["white"], "meaningSpeak": "白色", "meaningFull": "白色；白色的", "page": "p. 56", "example": "Black and white!", "exampleCn": "黑色与白色！"},
            {"word": "black", "ipa": "/blæk/", "syllables": ["black"], "meaningSpeak": "黑色", "meaningFull": "黑色；黑色的", "page": "p. 56", "example": "Black, black, sit down.", "exampleCn": "黑色，黑色，请坐下。"}
        ]
    },
    {
        "unitId": "pep3a-unit6",
        "order": 6,
        "badge": "Unit 6",
        "title": "Useful numbers · 有用的数字",
        "subtitle": "数字 1–10、年龄与整点时间词汇（教材 p. 64–69）",
        "theme": "#E11D48",
        "words": [
            {"word": "one", "ipa": "/wʌn/", "syllables": ["one"], "meaningSpeak": "一", "meaningFull": "一", "page": "p. 65", "example": "One more cut for the dog.", "exampleCn": "再切一块给小狗。"},
            {"word": "two", "ipa": "/tuː/", "syllables": ["two"], "meaningSpeak": "二", "meaningFull": "二", "page": "p. 65", "example": "How many apples? Two.", "exampleCn": "几个苹果？两个。"},
            {"word": "three", "ipa": "/θriː/", "syllables": ["three"], "meaningSpeak": "三", "meaningFull": "三", "page": "p. 65", "example": "One, two, three!", "exampleCn": "一，二，三！"},
            {"word": "four", "ipa": "/fɔː(r)/", "syllables": ["four"], "meaningSpeak": "四", "meaningFull": "四", "page": "p. 65", "example": "One, two, three, four!", "exampleCn": "一，二，三，四！"},
            {"word": "five", "ipa": "/faɪv/", "syllables": ["five"], "meaningSpeak": "五", "meaningFull": "五", "page": "p. 64", "example": "I'm five years old.", "exampleCn": "我五岁了。"},
            {"word": "six", "ipa": "/sɪks/", "syllables": ["six"], "meaningSpeak": "六", "meaningFull": "六", "page": "p. 67", "example": "Six yuan, please.", "exampleCn": "请付六元。"},
            {"word": "seven", "ipa": "/ˈsevn/", "syllables": ["sev", "en"], "meaningSpeak": "七", "meaningFull": "七", "page": "p. 68", "example": "It's seven o'clock.", "exampleCn": "七点钟了。"},
            {"word": "eight", "ipa": "/eɪt/", "syllables": ["eight"], "meaningSpeak": "八", "meaningFull": "八", "page": "p. 68", "example": "I have eight apples.", "exampleCn": "我有八个苹果。"},
            {"word": "nine", "ipa": "/naɪn/", "syllables": ["nine"], "meaningSpeak": "九", "meaningFull": "九", "page": "p. 68", "example": "Nine birds in the tree.", "exampleCn": "树上有九只鸟。"},
            {"word": "ten", "ipa": "/ten/", "syllables": ["ten"], "meaningSpeak": "十", "meaningFull": "十", "page": "p. 67", "example": "That's ten yuan, please.", "exampleCn": "一共十元，谢谢。"},
            {"word": "old", "ipa": "/əʊld/", "syllables": ["old"], "meaningSpeak": "岁", "meaningFull": "（多少）岁；年纪；旧的", "page": "p. 64", "example": "How old are you?", "exampleCn": "你几岁了？"},
            {"word": "year", "ipa": "/jɪə(r)/", "syllables": ["year"], "meaningSpeak": "年纪", "meaningFull": "年纪；年", "page": "p. 64", "example": "I'm five years old.", "exampleCn": "我五岁了。"},
            {"word": "o'clock", "ipa": "/əˈklɒk/", "syllables": ["o'", "clock"], "meaningSpeak": "点钟", "meaningFull": "（表示整点）……点钟", "page": "p. 69", "example": "It's seven o'clock. Hurry!", "exampleCn": "七点钟了。快点！"},
            {"word": "cut", "ipa": "/kʌt/", "syllables": ["cut"], "meaningSpeak": "切块", "meaningFull": "切块", "page": "p. 69", "example": "One more cut for the dog.", "exampleCn": "再切一块给小狗。"},
            {"word": "eat", "ipa": "/iːt/", "syllables": ["eat"], "meaningSpeak": "吃", "meaningFull": "吃", "page": "p. 69", "example": "Let's eat!", "exampleCn": "我们开吃吧！"},
            {"word": "cake", "ipa": "/keɪk/", "syllables": ["cake"], "meaningSpeak": "蛋糕", "meaningFull": "蛋糕", "page": "p. 69", "example": "Happy birthday! Nice cake!", "exampleCn": "生日快乐！好棒的蛋糕！"}
        ]
    },
    {
        "unitId": "bonus-long-words",
        "order": 7,
        "badge": "长词进阶",
        "title": "Challenge · 多音节长词分块挑战",
        "subtitle": ">= 6 字母长词自适应音节托盘与防遗忘节拍训练",
        "theme": "#4F46E5",
        "words": [
            {"word": "elephant", "ipa": "/ˈelɪfənt/", "syllables": ["el", "e", "phant"], "meaningSpeak": "大象", "meaningFull": "大象（3 音节 · 8 字母）", "page": "p. 32", "example": "The elephant has big ears.", "exampleCn": "大象有大大的耳朵。"},
            {"word": "afternoon", "ipa": "/ˌɑːftəˈnuːn/", "syllables": ["af", "ter", "noon"], "meaningSpeak": "下午", "meaningFull": "下午（3 音节 · 9 字母）", "page": "拓展", "example": "Good afternoon!", "exampleCn": "下午好！"},
            {"word": "grandfather", "ipa": "/ˈɡrænfɑːðə(r)/", "syllables": ["grand", "fa", "ther"], "meaningSpeak": "爷爷", "meaningFull": "（外）祖父；爷爷（3 音节 · 11 字母）", "page": "p. 17", "example": "My grandfather is kind.", "exampleCn": "我的爷爷很慈祥。"},
            {"word": "grandmother", "ipa": "/ˈɡrænmʌðə(r)/", "syllables": ["grand", "mo", "ther"], "meaningSpeak": "奶奶", "meaningFull": "（外）祖母；奶奶（3 音节 · 11 字母）", "page": "p. 17", "example": "I love my grandmother.", "exampleCn": "我爱我的奶奶。"},
            {"word": "strawberry", "ipa": "/ˈstrɔːbəri/", "syllables": ["straw", "ber", "ry"], "meaningSpeak": "草莓", "meaningFull": "草莓（3 音节 · 10 字母）", "page": "拓展", "example": "I like sweet strawberries.", "exampleCn": "我喜欢甜草莓。"},
            {"word": "watermelon", "ipa": "/ˈwɔːtəmelən/", "syllables": ["wa", "ter", "mel", "on"], "meaningSpeak": "西瓜", "meaningFull": "西瓜（4 音节 · 10 字母）", "page": "拓展", "example": "The watermelon is green and red.", "exampleCn": "西瓜外绿内红。"},
            {"word": "classroom", "ipa": "/ˈklɑːsruːm/", "syllables": ["class", "room"], "meaningSpeak": "教室", "meaningFull": "教室（复合双音节 · 9 字母）", "page": "拓展", "example": "Welcome to our classroom!", "exampleCn": "欢迎来到我们的教室！"},
            {"word": "butterfly", "ipa": "/ˈbʌtəflaɪ/", "syllables": ["but", "ter", "fly"], "meaningSpeak": "蝴蝶", "meaningFull": "蝴蝶（3 音节 · 9 字母）", "page": "拓展", "example": "Look at the colourful butterfly.", "exampleCn": "看那只五颜六色的蝴蝶。"}
        ]
    }
]


def main() -> None:
    UNITS_DIR.mkdir(parents=True, exist_ok=True)
    for idx, unit in enumerate(UNITS):
        fname = f"{idx:02d}_{unit['unitId'].replace('-', '_')}.json"
        out_path = UNITS_DIR / fname
        out_path.write_text(json.dumps(unit, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote {out_path.name} ({len(unit['words'])} words)")


if __name__ == "__main__":
    main()
