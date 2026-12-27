// الطالب اختار امتحان وضغط "ابدأ": بنسجّل وقت البدء على السيرفر
const { db, enc, getExam, readQuestions, examPayload, logEvent, handler, UserError, nameKey, shuffledIds } = require('./_lib');

module.exports = handler(async ({ name, examId }) => {
  const exam = await getExam(examId);
  if (!exam || exam.status !== 'published') throw new UserError('الامتحان ده مش متاح دلوقتي.');
  // ميعاد الفتح: قبله محدش يقدر يبدأ (الطالب بيشوف عدّاد تنازلي لحد المعاد)
  if (exam.opens_at && Date.now() < new Date(exam.opens_at).getTime()) {
    const e = new UserError('الامتحان لسه ما فتحش.');
    e.notYet = true;
    throw e;
  }
  name = String(name || '').trim().replace(/\s+/g, ' ');
  if (name.length < 3) throw new UserError('من فضلك اكتب اسمك بالكامل.');
  if (name.length > 100) throw new UserError('الاسم طويل جدًا.');
  const key = nameKey(name);
  if (key.replace(/\s/g, '').length < 3) throw new UserError('من فضلك اكتب اسمك بالكامل.');

  const qs = await readQuestions(exam.id);
  if (!qs.length) throw new UserError('الامتحان ده لسه مفيهوش أسئلة.');

  // الطالب ده المدرس رجّعه للامتحان؟ يدخل بنفس اسمه من أي جهاز ويكمّل بإجاباته القديمة
  // (بيتاخد مرة واحدة بس، عشان محدش تاني يقدر يدخل باسمه بعد كده)
  const claimed = await db('sessions?exam_id=eq.' + exam.id + '&name_key=eq.' + enc(key) + '&reclaim=is.true&submitted_at=is.null',
    { method: 'PATCH', body: { reclaim: false }, prefer: 'return=representation' });
  if (claimed && claimed.length) {
    await logEvent(claimed[0], 'back', 'دخل تاني بعد ما اترجّع للامتحان');
    return Object.assign(examPayload(claimed[0], exam, qs), { reclaimed: true });
  }

  let rows;
  try {
    rows = await db('sessions', { method: 'POST', body: { exam_id: exam.id, name, name_key: key, q_order: exam.shuffle === false ? null : shuffledIds(qs) }, prefer: 'return=representation' });
  } catch (e) {
    if (/Supabase 409/.test(e.message) || /23505/.test(e.message)) {
      throw new UserError('الاسم ده دخل الامتحان ده قبل كده. لو ده اسمك ومحتاج تدخل تاني، كلّم المدرس.');
    }
    throw e;
  }
  return examPayload(rows[0], exam, qs);
});
