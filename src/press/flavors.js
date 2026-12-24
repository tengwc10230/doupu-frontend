/* 風味描述 → 圖案。管理者想寫什麼都行：先找認得的詞，再退到同類（花、莓、茶、堅果……），
   都沒有就回傳 null，圖版改畫原本的大咖啡枝。 */

// [圖案, 顏色或品種, 詞]。詞用頓號隔開；英文一律小寫
const EXACT = [
  ['strawberry', , '草莓、士多啤梨、strawberry'],
  ['blueberry', , '藍莓、蓝莓、藍梅、blueberry'],
  ['bramble', 'red', '覆盆子、覆盆莓、樹莓、树莓、紅莓、蔓越莓、raspberry、cranberry'],
  ['bramble', 'black', '黑莓、桑葚、桑椹、桑果、blackberry、mulberry'],
  ['currant', 'black', '黑醋栗、黑加侖、黑加仑、接骨木、blackcurrant、black currant、elderberry'],
  ['currant', 'red', '紅醋栗、红醋栗、醋栗、洛神花、洛神、redcurrant、red currant'],
  ['cherry', 'red', '櫻桃、樱桃、車厘子、cherry'],
  ['cherry', 'black', '黑櫻桃、黑樱桃、black cherry'],
  ['apple', 'red', '蘋果、苹果、紅蘋果、apple、山楂'],
  ['apple', 'green', '青蘋果、青苹果、green apple'],
  ['pear', , '水梨、西洋梨、洋梨、梨子、梨、pear'],
  ['peach', 'pink', '水蜜桃、蜜桃、桃子、紅桃、黃桃、油桃、peach、nectarine'],
  ['peach', 'white', '白桃、white peach'],
  ['stonefruit', , '杏桃、杏子、杏、杏脯、核果、枇杷、apricot'],
  ['plum', 'yellow', '黃李、黄李、李子、mirabelle'],
  ['plum', 'red', '紅李、黑李、梅子、烏梅、紫蘇梅、青梅、plum'],
  ['citrus', 'lemon', '檸檬、柠檬、黃檸檬、lemon、柚子、yuzu、香橼'],
  ['citrus', 'orange', '柑橘、柳橙、柳丁、甜橙、血橙、香吉士、orange、citrus、陳皮、橙皮'],
  ['citrus', 'grapefruit', '葡萄柚、西柚、grapefruit'],
  ['citrus', 'lime', '萊姆、莱姆、青檸、青柠、金桔檸檬、lime、卡曼橘'],
  ['citrus', 'bergamot', '佛手柑、香檸檬、bergamot'],
  ['citrus', 'pomelo', '蜜柚、文旦、白柚、pomelo'],
  ['mandarin', , '橘子、蜜柑、蜜橘、椪柑、砂糖橘、金桔、金棗、桔子、tangerine、mandarin、kumquat'],
  ['lychee', , '荔枝、紅毛丹、lychee、litchi'],
  ['longan', , '龍眼乾、龍眼、龙眼、桂圓、桂圆、longan'],
  ['grape', 'purple', '葡萄、巨峰、巨峰葡萄、紅葡萄、紫葡萄、grape'],
  ['grape', 'green', '白葡萄、青葡萄、麝香葡萄、綠葡萄、white grape、muscat'],
  ['raisin', , '葡萄乾、葡萄干、提子乾、蜜棗、椰棗、紅棗、黑棗、棗、李子乾、果乾、raisin、prune、dates'],
  ['tomato', , '小番茄、番茄、蕃茄、聖女番茄、西紅柿、tomato'],
  ['pomegranate', , '紅石榴、石榴、pomegranate'],
  ['fig', , '無花果、无花果、fig'],
  ['mango', , '芒果、熱帶水果、木瓜、mango、papaya、tropical fruit'],
  ['pineapple', , '鳳梨、凤梨、菠蘿、菠萝、pineapple'],
  ['banana', , '香蕉、芭蕉、banana'],
  ['passionfruit', , '百香果、熱情果、passionfruit、passion fruit、芭樂、番石榴、guava'],
  ['melon', , '西瓜、哈密瓜、香瓜、甜瓜、蜜瓜、melon'],
  ['coconut', , '椰子、椰奶、椰香、椰糖、coconut'],

  ['jasmine', , '茉莉、茉莉花、梔子花、栀子花、野薑花、jasmine'],
  ['rose', , '玫瑰、玫瑰花、薔薇、牡丹、山茶花、rose'],
  ['osmanthus', , '桂花、金木犀、osmanthus'],
  ['blossom', , '柑橘花、橙花、橘子花、檸檬花、柚子花、柚花、咖啡花、orange blossom、neroli'],
  ['lavender', , '薰衣草、紫羅蘭、lavender、violet'],
  ['flower', , '洋甘菊、菊花、百合、扶桑花、木槿、蘭花、chamomile、hibiscus、lily'],

  ['almond', , '杏仁、扁桃仁、烤杏仁、almond、marzipan'],
  ['hazelnut', , '榛果、榛子、夏威夷豆、栗子、hazelnut、macadamia、chestnut'],
  ['walnut', , '核桃、胡桃、碧根果、山核桃、walnut、pecan'],
  ['cashew', , '腰果、cashew'],
  ['peanut', , '花生、花生醬、花生糖、烤花生、peanut、peanut butter'],
  ['nuts', , '堅果、坚果、烤堅果、綜合堅果、開心果、松子、芝麻、pistachio、nuts'],

  ['honey', , '蜂蜜、花蜜、龍眼蜜、honey、nectar'],
  ['caramel', , '焦糖、caramel'],
  ['toffee', , '太妃糖、太妃、牛軋糖、奶油糖、水果糖、糖果、toffee、butterscotch、candy'],
  ['sugar', , '黑糖、紅糖、红糖、二砂、糖蜜、方糖、brown sugar、molasses、panela'],
  ['cane', , '蔗糖、甘蔗、甘蔗汁、cane sugar、sugarcane、sugar cane、冬瓜糖'],
  ['maple', , '楓糖、枫糖、楓糖漿、maple、maple syrup'],
  ['pudding', , '焦糖布丁、布丁、烤布蕾、布蕾、奶酪、pudding、creme brulee、crème brûlée'],
  ['chocolate', 'dark', '巧克力、黑巧克力、朱古力、dark chocolate、chocolate'],
  ['chocolate', 'milk', '牛奶巧克力、白巧克力、milk chocolate'],
  ['cocoa', , '可可、黑可可、可可粉、可可碎粒、可可豆、cocoa、cacao、cacao nibs'],
  ['vanilla', , '香草、香草莢、香莢蘭、vanilla'],
  ['cream', , '奶油、牛油、鮮奶油、乳酪、起司、butter、cream、cheese'],
  ['bread', , '烤麵包、烤面包、麵包、面包、吐司、烤吐司、餅乾、饼干、bread、toast、biscuit、cookie'],
  ['grain', , '麥芽、小麥、大麥、麥子、燕麥、穀物、谷物、稻米、玄米、malt、barley、cereal、oat'],

  ['tea', 'black', '紅茶、红茶、伯爵茶、伯爵、大吉嶺、阿薩姆、普洱、black tea、earl grey'],
  ['tea', 'amber', '烏龍茶、乌龙茶、烏龍、鐵觀音、東方美人、焙茶、麥茶、oolong'],
  ['tea', 'green', '綠茶、绿茶、煎茶、抹茶、白茶、包種茶、青茶、green tea、white tea'],
  ['cinnamon', , '肉桂、桂皮、cinnamon、cassia'],
  ['cardamom', , '荳蔻、豆蔻、小荳蔻、肉荳蔻、cardamom、nutmeg'],
  ['anise', , '八角、茴香、大茴香、丁香、甘草、star anise、anise、clove、licorice'],
  ['wine', , '紅酒、红酒、酒香、葡萄酒、白酒、wine'],
  ['whisky', , '威士忌、蘭姆酒、萊姆酒、兰姆酒、白蘭地、波本、rum、whisky、whiskey、brandy、bourbon'],
  ['cedar', , '雪松、松木、檜木、杉木、松針、檀木、檀香、木質、木质、cedar、pine、sandalwood'],
  ['smoke', , '煙燻、烟熏、煙熏、煙燻味、炭燒、炭烤、焙火、smoky、smoke'],
  ['tobacco', , '菸草、煙草、烟草、菸葉、雪茄、tobacco、cigar'],
  ['herb', , '薄荷、香茅、檸檬草、羅勒、迷迭香、鼠尾草、草本、香草植物、mint、basil、lemongrass、herbal'],
]

const FAMILY = [
  ['blossom', , 'blossom'],
  ['flower', , '花、flower、floral'],
  ['bramble', 'red', '莓、berry、berries'],
  ['nuts', , '果仁、仁、nut'],
  ['raisin', , '乾果、蜜餞、dried fruit'],
  ['tea', 'black', '茶、tea'],
  ['wine', , '酒、發酵、winey'],
  ['citrus', 'orange', '柑、橘、桔、橙、柚、檸'],
  ['peach', 'pink', '桃'],
  ['plum', 'red', '李、梅'],
  ['melon', , '瓜'],
  ['anise', , '香料、辛香、spice、spicy'],
  ['herb', , '草、薄荷、herb'],
  ['cedar', , '木、松、杉、wood'],
  ['honey', , '蜜'],
  ['sugar', , '糖、sugar、sweet'],
  ['cream', , '奶、乳、milk'],
  ['grain', , '麥、穀、米'],
]

const index = (list) =>
  list.flatMap(([kind, tint, words]) =>
    words.split('、').map((word) => ({ word, motif: tint ? { kind, tint } : { kind } })),
  )
const exact = index(EXACT)
const family = index(FAMILY)

/** 中文的中心詞在後面（柑橘花是花、焦糖布丁是布丁），所以取結尾最靠後的，一樣就取最長的 */
function last(list, text) {
  let best
  for (const { word, motif } of list) {
    const at = text.lastIndexOf(word)
    if (at < 0) continue
    const end = at + word.length
    if (!best || end > best.end || (end === best.end && word.length > best.size))
      best = { end, size: word.length, motif }
  }
  return best?.motif
}

/** 一個風味詞 → { kind, tint? }，不認得是 null */
export function motifOf(note) {
  const text = String(note ?? '')
    .trim()
    .toLowerCase()
  return last(exact, text) ?? last(family, text) ?? null
}

// 很多豆子都有的底味：旁邊有更特別的味道時當配角
const COMMON = new Set(['caramel', 'toffee', 'sugar', 'cane', 'cocoa'])

/** 前景要畫的一到兩樣東西，[主角, 配角]：取前兩個認得又不重複的詞，底味讓位。note 是原本的詞 */
export function pickMotifs(notes) {
  const found = []
  for (const note of notes ?? []) {
    const m = motifOf(note)
    if (m && !found.some((f) => f.kind === m.kind && f.tint === m.tint)) found.push({ ...m, note })
    if (found.length === 2) break
  }
  const [a, b] = found
  return b && COMMON.has(a.kind) && !COMMON.has(b.kind) ? [b, a] : found
}
