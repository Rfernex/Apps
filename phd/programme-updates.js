/* Public programme corrections. Keep application IDs and reusable document progress. */
(function (root) {
  const source = 'https://www.upf.edu/web/econ/incoming-students1';
  const admissions = 'https://bse.eu/masters-degrees/admissions';
  function correctBSE(apps) {
    return (apps || []).map(a => {
      if (a.id === 'copenhagen' && a.shortlistRevision !== '2026-10-19') return {...a, shortlistRevision:'2026-10-19', status:'planned', school:'University of Copenhagen', program:'PhD in Economics · CEBI research interest', deadline:'2027-01-15', deadlineConfirmed:false, portalUrl:'https://www.economics.ku.dk/phd/til-ansoegere/', previousNotes:a.notes, notes:'Restored 19 October 2026. General Economics route, with CEBI as research fit rather than a separately confirmed vacancy. Provisional 15 January 2027 follows the department’s annual January 15 rule; a conflicting legacy page says May 1. The actual 2027 call governs. Confirm funding, document limits and referee requirements when advertised.', admissionProcess:'Annual scholarship application. Contact a potential supervisor before applying (department advice). Prepare a project description using the shared proposal core. Interview rounds and response dates await the specific call.', admissionProcessSources:'https://www.economics.ku.dk/phd/til-ansoegere/\nhttps://socialsciences.ku.dk/phd/how-to-obtain-a-phd-scholarship/financing-and-types-of-phd-scholarships/', admissionProcessCheckedAt:'2026-10-19', funding:'Apply to a funded scholarship vacancy; exact terms depend on the advertised position.', docs:(a.docs||[]).map(d=> /proposal|project description/i.test(d.name)?{...d,guidance:'Define research objectives, questions, literature, data, theory and methods. Adapt the shared proposal. Confirm length and format in the actual call.',guidanceSource:'https://socialsciences.ku.dk/phd/how-to-obtain-a-phd-scholarship/financing-and-types-of-phd-scholarships/',guidanceCheckedAt:'2026-10-19'}:d)};

      if (['nus','smu'].includes(a.id) && a.shortlistRevision !== '2026-10-18') return {...a, shortlistRevision:'2026-10-18', status:'deferred', deadline:'', previousDeadline:a.deadline, notes:(a.notes || '')+'\n\nRemoved from the active 2026–27 shortlist at your request on 18 October 2026. Records retained; excluded from preparation workload.'};
      if (a.id === 'nhh' && a.shortlistRevision !== '2026-10-18') return {...a, shortlistRevision:'2026-10-18', status:'planned', deadline:'2027-01-15', deadlineConfirmed:true, notes:'Reactivated at your request on 18 October 2026. NHH lists 15 January 2027 as its main admission deadline. Confirm the Economics vacancy when the main-round advertisements appear (normally mid-November). The advertised position governs any special requirements. Existing document progress retained.', admissionProcess:'Apply to the advertised Economics PhD Research Scholar vacancy. Main admission deadline: 15 January 2027. Shortlisted candidates are interviewed; check the vacancy and Jobbnorge for the selection timetable.', admissionProcessSources:'https://www.nhh.no/en/study-programmes/phd-programme-at-nhh/admission/', admissionProcessCheckedAt:'2026-10-18', funding:'Salaried PhD Research Scholar position. Confirm salary, contract length and teaching duties in the forthcoming Economics vacancy; older salary figures are not a current offer.'};
      if (a.id !== 'barcelona' || a.programmeRevision === 'bse-upf-2026-10-18') return a;
      const obsolete = d => /research proposal|master.s thesis|grade-equivalency/i.test(d.name || '');
      const docs = (a.docs || []).filter(d => !obsolete(d)).map(d => {
        if (/\bGRE\b/i.test(d.name)) return {...d, name:'GRE General Test score (required)', optional:false, guidance:'Required for the PhD Track; use the result from your scheduled GRE test.', guidanceSource:source};
        if (/^CV$/i.test(d.name)) return {...d, name:'CV (maximum 2 pages)', guidanceSource:admissions};
        return d;
      });
      if (!docs.some(d => /statement of purpose/i.test(d.name))) docs.push({id:'bse_statement_of_purpose', name:'Statement of purpose (maximum 1,000 words)', status:'missing', file:null, guidance:'Ideally one page. Explain quantitative preparation, research experience, programme fit and career goals. This is the Economics PhD Track brief, not the separate Management MRes proposal.', guidanceSource:admissions, guidanceCheckedAt:'2026-10-18'});
      if (!docs.some(d => /passport/i.test(d.name))) docs.push({id:'bse_passport',name:'Passport copy',status:'missing',file:null,guidanceSource:admissions});
      return {...a, programmeRevision:'bse-upf-2026-10-18', school:'Barcelona School of Economics (BSE / UPF)', program:'Economics PhD Track → UPF', deadline:'2027-01-15', deadlineConfirmed:true, portalUrl:'https://apply.bse.eu/', emailDomain:'bse.eu', fee:'100',
        funding:'Year-one tuition waivers and living-cost scholarships are selective; do not assume full funding. See UPF’s programme funding table.',
        notes:'Target: BSE Economics PhD Track, the first year of the UPF doctoral pathway. Requirements and dates checked 18 October 2026. The prior UB entry was for a different institution. Reusable document progress is retained; former UB-only documents are archived in the exported application data.',
        admissionProcess:'Apply through BSE for the Economics PhD Track by 15 January 2027; UPF lists decisions in mid-March. Two academic references and GRE are required. No separate research proposal is listed for this route.',
        admissionProcessSources:source+'\n'+admissions, admissionProcessCheckedAt:'2026-10-18', docs,
        previousProgramme:{...(a.previousProgramme || {}),school:a.school,notes:a.notes,docs:[...(a.previousProgramme?.docs || []),...(a.docs || []).filter(obsolete)]}
      };
    }).map(enrichProgramme).map(refreshShortlist).map(refreshUBC).map(refreshDeadlineDetails).map(refreshDocuments).map(refreshStatements).map(a => a.docs ? {...a, docs:a.docs.map(d => /November 27 test result/.test(d.guidance || '') ? {...d,guidance:d.guidance.replace(/November 27 test result/g, 'scheduled GRE test result')} : d)} : a);
  }
  /* Statement, letter and proposal formats, checked 14 December 2026: [application id, document name, guidance, source]. */
  const STATEMENT_FORMATS = [
    ["ubc", /statement/i, "UBC calls this the Statement of Intent. Maximum two pages on US-letter paper, one-inch margins, single-spaced, 12-point Times New Roman or a similar professional font. The department sets no questions. UBC’s general advice is to cover your research topic, your preparation, your goals and why this programme, naming specific faculty members and projects. AI: ideas and wording must be your own, and any text produced by generative AI must be cited.", "https://economics.ubc.ca/graduate/phd-program/"],
    ["toronto", /statement/i, "Required. PDF, maximum two pages, uploaded in the application. No questions, template or word limit published beyond the page cap. Suggested outline (advice, not a university rule): research preparation, the questions you hope to explore, and why Toronto fits.", "https://www.economics.utoronto.ca/index.php/index/graduate/apply"],
    ["sse", /statement/i, "In English, at most 1,500 words. Set out your plans for PhD studies, your research interests and your career objectives. Motivation is part of the assessment. No format rules published. The thesis or essay is a separate upload.", "https://www.hhs.se/en/education/phd/economics/admission/"],
    ["uzh", /statement/i, "In English, at most 1,500 words, on your plans for doctoral studies and your career objectives. The essay is a separate upload. The checklist has a 2021–2022 file name, but the admissions page still linked to it on 14 December 2026. Confirm the limit in the portal.", "https://www.uzh.ch/dam/jcr:dc364b35-d5e6-4e5d-bde1-5425d8901f93/220103_Checklist_Online_Tool_2021-2022.pdf"],
    ["eui", /research statement/i, "At most 1,500 words, in English, in this order: (1) a short motivation for a PhD at the EUI, (2) background, with short abstracts of completed and ongoing research and intended research areas, (3) a summary of advanced economics and mathematics courses, with textbooks and topics. PDF up to 1 MB, standard font, line spacing 1 or 1.5. In the form, also name one or more possible supervisors, but do not contact them. AI: it must not write substantial parts, and any AI-generated content must be declared with the tool, version, use and reasons.", "https://www.eui.eu/apply?id=doctoral-programme-in-economics&subpage=informationForApplicants"],
    ["bocconi", /statement/i, "At most 1,200 words on your motivation for a Bocconi PhD, research interests and professional goals. Confirmed in the 2027–28 call. The statement and reference letters together count for up to 40 points out of 100, and 60 points are needed for admission. No separate research proposal for Economics and Finance.", "https://www.unibocconi.it/sites/default/files/media/attachments/Bando_43_ciclo_27_28_final_signed.pdf"],
    ["bgse", /statement/i, "No length or format requirement, as the FAQ confirms. Outline your academic background, specific research areas, objectives for graduate study and career goals, ideally showing how they align with the expertise of Bonn faculty. PDF up to 2,000 KB. Source: the November 2026 application guide.", "https://www.econ.uni-bonn.de/bgse/en/apply-now/application-guide-2023-master-economic-research_doctoral-program.pdf"],
    ["mcgill", /statement/i, "Roughly one page. Give your background, including which economics courses you have taken, and briefly explain why you want to study economics. Uploaded with the supporting documents. Check the portal for any updated 2027 prompt.", "https://www.mcgill.ca/economics/graduates/incoming/faqs"],
    ["barcelona", /statement/i, "Ideally one page, maximum 1,000 words. Suggested structure: a 3–4 line introduction, academic and technical background, why this programme (courses, faculty), skills you expect to develop, long-term goals. A thorough account of your recent mathematical background is essential. Give evidence rather than a life story, and quantify achievements. No separate research proposal.", "https://bse.eu/masters-degrees/admissions"],
    ["lmu", /motivation/i, "One page at most, in English, PDF. Be specific about your past studies, your reasons for choosing MGSE, your fields of interest and your long-term professional aims. The guide calls this letter key to the application and advises against being generic. Research topics or ideas may be included, but no full research proposal is required.", "https://cms-cdn.lmu.de/media/05-econ/econ/dokumente/mgse-application-guide-2025.pdf"],
    ["bi_oslo", /personal statement/i, "Short, with no word count given. Describe your research interests and potential research projects, and name the BI Department of Economics faculty members you would like to work with. Full research proposals are not required.", "https://bi.easycruit.com/vacancy/3664851/200453?iso=gb"],
    ["nhh", /statement/i, "250–300 words describing your motivation for applying for this position. Upload it as a separate file. Confirmed in vacancy 312070.", "https://www.jobbnorge.no/ledige-stillinger/joblisting/pdf/312070"],
    ["nhh", /proposal/i, "2,000–4,000 words describing the aims, research questions and motivation of the proposed research. NHH treats it as tentative. Preference goes to questions that match the department’s research interests and available supervision. Upload it as a separate file. Confirmed in vacancy 312070.", "https://www.jobbnorge.no/ledige-stillinger/joblisting/pdf/312070"],
    ["uio", /cover letter/i, "Apply to vacancy 311287 in Jobbnorge. An application letter is required, with no length or content given. The evaluation considers your motivation and your academic and personal prerequisites to carry out the project.", "https://www.jobbnorge.no/ledige-stillinger/joblisting/pdf/311287"],
    ["uio", /proposal/i, "5–10 pages, 12-point type, single line spacing. Cover the topic, research questions grounded in theory and literature, methods, ethics, timeline, resource needs and a literature list. The proposal’s quality is the main criterion in the faculty guidelines. Fit with the department’s research strategy and supervision capacity also counts. In English or a Scandinavian language.", "https://www.sv.uio.no/english/research/phd/application/project-prop.html"],
    ["oxford", /research proposal/i, "At most 1,500 words, bibliography excluded, in English. Cover background, methodology, expected results and contribution to the field. Coherence and originality are among the criteria. No separate statement of purpose is listed. AI: spelling, grammar and formatting help is allowed, but it must not generate ideas or arguments, and its use for initial research should be declared in a footnote.", "https://www.ox.ac.uk/admissions/graduate/courses/dphil-economics"],
    ["oxford", /written work/i, "One academic essay or other writing sample from your most recent qualification, at most 2,000 words. An extract from longer work is allowed. The proposal does not substitute for it.", "https://www.ox.ac.uk/admissions/graduate/courses/dphil-economics"],
    ["jhu", /statement/i, "Required in English. No length found: the Krieger School refers applicants to the department, and the department page does not mention the statement. Check the portal for a limit.", "https://krieger.jhu.edu/graduate-admissions/apply/how-to-apply/"],
    ["unige", /motivation/i, "Required, with no length or content published. Identify the Economics doctorate and explain your academic preparation and research interests. An older faculty checklist asks for the words “Application to PhD program in Economics”. Applications now appear to go through an online form, open until 28 February.", "https://www.unige.ch/gsem/en/programs/phd/admissions"],
    ["pse_ape", /motivation/i, "Three pages maximum, according to PSE’s document list from 2024. English is strongly recommended and French is accepted. The portal lists the 2027 campaign as closing on 5 March 2027 at 12:00 Paris time.", "https://www.parisschoolofeconomics.eu/app/uploads/2024/04/required-documents-for-master-scaled.jpeg"]
  ];
  function refreshStatements(a) {
    const formats = STATEMENT_FORMATS.filter(f => f[0] === a.id);
    if (!a.docs || a.statementRevision === '2026-12-14' || !(formats.length || a.id === 'ucl')) return a;
    const docs = a.docs.map(d => {
      const format = formats.find(f => f[1].test(d.name || ''));
      return format ? {...d, guidance:format[2], guidanceSource:format[3], guidanceCheckedAt:'2026-12-14'} : d;
    });
    if (a.id === 'ucl' && !docs.some(d => /statement/i.test(d.name || ''))) docs.push({id:'ucl_research_interests', name:'Brief statement of research interests (check the form)', status:'missing', file:null, optional:true,
      guidance:'The department FAQ asks only for a brief statement of research interests and says a research proposal is not compulsory. No length is given. The course page does not list a statement among the required documents, so check the application form.',
      guidanceSource:'https://www.ucl.ac.uk/economics/study/postgraduate/frequently-asked-questions', guidanceCheckedAt:'2026-12-14'});
    return {...a, statementRevision:'2026-12-14', docs};
  }
  function refreshUBC(a) {
    if (a.id !== 'ubc' || a.informationRevision === '2026-10-27-ubc') return a;
    const source = 'https://www.grad.ubc.ca/prospective-students/graduate-degree-programs/phd-economics';
    const department = 'https://economics.ubc.ca/graduate/phd-program/';
    const sources = [...new Set((a.admissionProcessSources || '').split(/\s+/).filter(Boolean).concat(source, department))].join('\n');
    const oldNotes = (a.notes || '').replace(/^Checked 3 October 2026\.[\s\S]*?\n\n(?=Placement:)/, '');
    const updated = {...a, informationRevision:'2026-10-27-ubc', informationCheckedAt:'27 October 2026',
      admissionProcessSources:sources, admissionProcessCheckedAt:'2026-10-27',
      programmeFacts:[...(a.programmeFacts || []),
        {title:'September 2027 intake deadlines',text:'Canadian and international applicants must submit the online PhD Economics application by 21 December 2026. Transcripts and all three referee letters are due 3 January 2027.',url:source}],
      notes:'Verified 27 October 2026: the September 2027 Economics PhD application closes 21 December 2026; transcripts and referee letters are due 3 January 2027.'+(oldNotes ? '\n\n'+oldNotes : '')};
    if (!a.deadline || a.deadline === '2026-12-15') {
      updated.deadline = '2026-12-21';
      updated.deadlineConfirmed = true;
    }
    return updated;
  }
  function refreshDeadlineDetails(a) {
    if (a.deadlineDetailsRevision === '2026-10-27-audit') return a;
    const details = {
      eui: {
        date:'2027-01-15', time:'14:00 CET',
        url:'https://www.eui.eu/apply?id=doctoral-programme-in-economics&subpage=informationForApplicants',
        text:'The Economics doctoral application, all required documents and references are due 15 January 2027 at 14:00 CET. A general EUI listing shows 23:59, but the programme-specific instructions and FAQ say 14:00; use the earlier time.'
      },
      oxford: {
        date:'2027-01-26', time:'12:00 UK time',
        url:'https://www.ox.ac.uk/admissions/graduate/courses/dphil-economics',
        text:'The direct DPhil in Economics application deadline is 26 January 2027 at 12:00 midday UK time. Submit early for scholarship consideration.'
      },
      iheid: {
        date:'2027-01-14',
        url:'https://www.graduateinstitute.ch/application',
        text:'The September 2027 PhD application closes 14 January 2027. Recommendation letters have a separate deadline of 22 January 2027. The earlier 15 October 2026 deadline applied only to applicants seeking the Swiss Government Excellence Scholarship.'
      },
      sse: {
        date:'2027-01-15', time:'23:59 CET',
        url:'https://www.hhs.se/education/phd/economics/economics-application/',
        text:'The Economics PhD application closes 15 January at 23:59 CET. GRE results must be available by the application deadline; referees are contacted through the portal.'
      }
    }[a.id];
    if (!details) return a;
    return {...a, deadlineDetailsRevision:'2026-10-27-audit', deadlineDetailsCheckedAt:'27 October 2026',
      deadlineTime:a.deadlineTime || details.time, deadlineTimeFor:a.deadlineTimeFor || (details.time ? details.date : undefined),
      programmeFacts:[...(a.programmeFacts || []),{title:'Deadline details checked',text:details.text,url:details.url}],
      admissionProcessSources:[...new Set((a.admissionProcessSources || '').split(/\s+/).filter(Boolean).concat(details.url))].join('\n')};
  }
  function refreshDocuments(a) {
    const sources = {
      toronto:'https://www.economics.utoronto.ca/index.php/research/graduate/faq/3',
      iheid:'https://www.graduateinstitute.ch/application',
      oxford:'https://www.ox.ac.uk/admissions/graduate/courses/dphil-economics',
      bocconi:'https://www.unibocconi.it/en/programs/phd/admission-phd-programs/preparing-apply',
      ubc:'https://economics.ubc.ca/graduate/phd-program/',
      eui:'https://www.eui.eu/apply?id=doctoral-programme-in-economics&subpage=informationForApplicants',
      sse:'https://www.hhs.se/education/phd/economics/economics-application/',
      barcelona:'https://bse.eu/masters-degrees/admissions',
      nhh:'https://www.nhh.no/en/study-programmes/phd-programme-at-nhh/admission/'
    };
    const source = sources[a.id];
    if (!source || a.documentRevision === '2026-10-27-audit') return a;
    const docs = (a.docs || []).map(d => {
      if (a.id === 'oxford' && /^Degree certificates$/i.test(d.name || '')) return {...d,name:'Degree certificates (only if requested)',optional:true,guidance:'The DPhil course page lists transcripts, not degree certificates, among required uploads. Keep this copy ready but do not upload unless the 2027 portal requests it.',guidanceSource:source,guidanceCheckedAt:'2026-10-27'};
      if (a.id === 'oxford' && /^Research proposal$/i.test(d.name || '')) return {...d,name:'Research proposal (maximum 1,500 words)',guidance:'The current course page specifies a maximum of 1,500 words. Recheck when its 2027/28 document guidance is updated.',guidanceSource:source,guidanceCheckedAt:'2026-10-27'};
      if (a.id === 'oxford' && /written work|writing sample/i.test(d.name || '')) return {...d,name:'Written work (one essay, maximum 2,000 words)',guidance:'A separate academic essay or extract is required; the proposal does not substitute for it. Recheck the 2027/28 course page.',guidanceSource:source,guidanceCheckedAt:'2026-10-27'};
      if (a.id === 'oxford' && /recommendation letters \(3\)/i.test(d.name || '')) return {...d,name:'Recommendation letters (register 3 referees)',guidance:'Register three referees. Oxford may start assessing with two references received by the course deadline, but may still require the third.',guidanceSource:source,guidanceCheckedAt:'2026-10-27'};
      if (a.id === 'iheid' && /recommendation letters \(2\)/i.test(d.name || '')) return {...d,name:'Recommendation letters (2–3)',guidance:'Provide 2–3 referees. Fewer than two leaves the file incomplete. Referees submit directly by 22 January 2027.',guidanceSource:source,guidanceCheckedAt:'2026-10-27'};
      if (a.id === 'ubc' && /^CV$/i.test(d.name || '')) return {...d,name:'CV (keep ready; not listed as a required upload)',optional:true,guidance:'The Vancouver School of Economics lists transcripts, three academic letters and a two-page statement of intent. Upload a CV only if the portal asks for it.',guidanceSource:source,guidanceCheckedAt:'2026-10-27'};
      if (a.id === 'nhh' && /^English test \(/i.test(d.name || '')) return {...d,name:'English test (if required): TOEFL iBT 4.5/90, IELTS 6.5 or PTE 62',guidance:'TOEFL iBT minimum is 4.5 for tests from 21 January 2026, or 90 for earlier tests. English-taught qualifying master’s degrees and other stated exemptions may waive this; check the vacancy.',guidanceSource:source,guidanceCheckedAt:'2026-10-27'};
      return d;
    });
    const add = (pattern,id,name,optional,guidance,guide=source) => {
      if (!docs.some(d => pattern.test(d.name || ''))) docs.push({id,name,status:'missing',file:null,optional,guidance,guidanceSource:guide,guidanceCheckedAt:'2026-10-27'});
    };
    if (a.id === 'toronto') add(/\bGRE\b/i,'toronto_gre_2027','GRE General Test score (required without a Canadian degree)',false,'Applicants without a Canadian university degree must submit GRE scores; the official score and scanned result must reach Toronto by 15 January 2027.','https://www.economics.utoronto.ca/index.php/index/public/page/162');
    if (a.id === 'iheid') add(/english (?:language|proficiency|test)/i,'iheid_english_2027','English-language evidence (unless exempt)',true,'Applicants with at least one year of full-time university study entirely in English are exempt with proof on the transcript or an attestation. Otherwise provide accepted test evidence; conditional offers require it by 30 May.');
    if (a.id === 'bocconi') {
      add(/english (?:language|proficiency|competence)/i,'bocconi_english_2027','English-language competence evidence',false,'Provide approved evidence of at least B2 English unless you qualify through native language or English-medium education.');
      add(/passport/i,'bocconi_passport_2027','International passport copy',false,'Required for the 2027/28 Economics and Finance PhD application.');
      add(/photo/i,'bocconi_photo_2027','Passport-format photo',false,'Required for the 2027/28 Economics and Finance PhD application.');
    }
    if (a.id === 'ubc') {
      add(/application fee/i,'ubc_fee_2027','Application fee',false,'The online application and payment are due 21 December 2026.');
      add(/english (?:language|proficiency|test)/i,'ubc_english_2027','English-language test evidence (if required)',true,'Applicants from a university outside Canada where English is not the primary language of instruction need a recent approved test. Check your exemption.','https://www.grad.ubc.ca/prospective-students/graduate-degree-programs/phd-economics');
    }
    if (a.id === 'eui') add(/short abstract/i,'eui_short_abstract_2027','Short abstract in portal (maximum 1,000 characters)',false,'The form asks for a short abstract of your research statement in addition to the 1,500-word statement.');
    if (a.id === 'sse') add(/english (?:language|proficiency|test)/i,'sse_english_2027','English-language test evidence (if required)',true,'Applicants without native English or an English-taught university programme must provide accepted English test evidence by the application deadline.');
    if (a.id === 'barcelona') add(/application fee/i,'bse_fee_2027','Application fee (€100)',false,'Pay the non-refundable fee through BSE when submitting the application.');
    const updated = {...a,documentRevision:'2026-10-27-audit',documentCheckedAt:'27 October 2026',docs,
      documentSources:[...new Set((a.documentSources || '').split(/\s+/).filter(Boolean).concat(source))].join('\n')};
    if (a.id === 'barcelona') {
      if (/^Year 1: €18,000 tuition/.test(a.funding || '')) updated.funding = 'Year 1 (2027/28): €18,500 tuition; selective partial/full waivers and a small number of scholarships with living support. Confirm the award in your offer.';
      updated.programmeFacts = (a.programmeFacts || []).map(f => f.title === 'Funding and fees'
        ? {...f,text:'BSE lists €18,500 tuition for the 2027/28 PhD Track. Selective waivers of 25–100% and a small number of scholarships with a stipend may be offered; no universal first-year funding guarantee.',url:'https://bse.eu/masters-degrees/economics-finance/upf-phd-track'} : f);
    }
    return updated;
  }
  function refreshShortlist(a) {
    if (!['toronto','ucl','bocconi'].includes(a.id) || a.informationRevision === '2026-10-25-shortlist') return a;
    const toronto = 'https://www.economics.utoronto.ca/index.php/index/public/page/162';
    const ucl = 'https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economics-mres';
    const bocconi = 'https://www.unibocconi.it/en/programs/phd/admission-phd-programs/preparing-apply';
    const sources = [...new Set((a.admissionProcessSources || '').split(/\s+/).filter(Boolean).concat(a.id === 'toronto' ? toronto : a.id === 'ucl' ? ucl : bocconi))].join('\n');
    const facts = a.id === 'toronto' ? [
      {title:'2027 deadline confirmed',text:'The application, fee, supplementary departmental form and all supporting documents are due 15 January 2027. The department advises submitting early. First offers normally arrive from mid-March to early April; all applicants hear by the end of June.',url:toronto}
    ] : a.id === 'ucl' ? [
      {title:'2027/28 deadline still to be confirmed',text:'UCL lists Economics MRes as the first year of the integrated MRes/PhD pathway, but its 2027/28 course page says the application deadline is to be confirmed. The tracker’s 13 January date is only a planning estimate from the previous cycle.',url:ucl}
    ] : [
      {title:'2027 deadline confirmed',text:'The Economics and Finance PhD application opens 3 November 2026 and closes 18 January 2027 at 23:59 CET. Decisions are due by 15 March 2027. The full 2027/28 call and financial conditions are scheduled for 3 November.',url:bocconi},
      {title:'Documents and references',text:'CV, academic records, statement of purpose, passport and photo are required. GRE/GMAT and up to three reference letters contribute to selection but are not mandatory; referees upload letters through the portal.',url:bocconi}
    ];
    const oldDeadline = a.id === 'bocconi' ? '2027-01-15' : a.id === 'ucl' ? '2027-01-13' : '2027-01-15';
    const mayUpdateDeadline = a.deadlineConfirmed !== true && (!a.deadline || a.deadline === oldDeadline);
    const updated = {...a, informationRevision:'2026-10-25-shortlist', informationCheckedAt:'25 October 2026',
      programmeFacts:[...(a.programmeFacts || []), ...facts], admissionProcessSources:sources, admissionProcessCheckedAt:'2026-10-25'};
    if (mayUpdateDeadline && a.id !== 'ucl') {
      updated.deadline = a.id === 'bocconi' ? '2027-01-18' : '2027-01-15';
      updated.deadlineConfirmed = true;
    }
    if (a.id === 'ucl') {
      if (mayUpdateDeadline) updated.deadlineConfirmed = false;
      if (a.portalUrl === 'https://www.ucl.ac.uk/economics/study/postgraduate/how-apply') updated.portalUrl = ucl;
    }
    if (a.id === 'bocconi' && /^⚠ NOT everyone is funded here/.test(a.funding || '')) {
      updated.previousFunding = a.funding;
      updated.funding = '2027/28 financial conditions are due with the full call on 3 November 2026. Previous-cycle fellowship and tuition figures are not confirmed for this intake.';
    }
    return updated;
  }
  function enrichProgramme(a) {
    if (!['barcelona','lmu'].includes(a.id) || a.informationRevision === '2026-10-19-details') return a;
    const bse = a.id === 'barcelona';
    const guide = bse ? admissions : 'https://www.econ.lmu.de/en/faculty/mgse/program-application/';
    const faq = 'https://www.econ.lmu.de/en/faculty/mgse/faqs/';
    const facts = bse ? [
      ['Route and eligibility', 'BSE PhD Track is year one of the UPF Economics doctorate, followed by the MRes and doctoral research. At least four years of university study are required; successful applicants often hold a master’s. The entering class is about 25.', source],
      ['Funding and fees', 'UPF lists €18,000 first-year tuition. Selected students receive partial/full waivers or living-cost scholarships. Most MRes/doctoral students receive funding, but first-year funding is not guaranteed. Check the individual offer and current fee table.', source],
      ['Placement evidence', 'UPF’s 2024–25 placements include Manchester, EBRD, Banco de España and Bruegel. These are doctoral outcomes, not outcomes for every BSE master’s programme. No comparable sector-wide placement rate is published here.', 'https://www.upf.edu/en/web/econ/job-market-placement-2024-2025'],
      ['Still to confirm', 'No interview-round schedule or offer-acceptance deadline is specified on the Economics admissions page. BSE is not an independently verified entry in our QS table; do not substitute the University of Barcelona’s rank.', source]
    ] : [
      ['Programme and eligibility', 'Four-year English-language doctorate; advanced microeconomics, macroeconomics and econometrics, followed by field courses and research. An economics or closely related quantitative master’s is expected, with a German-equivalent average of 2.5 or better. Preliminary transcripts are accepted while finishing.', guide],
      ['Funding and fees', 'No tuition. The FAQ describes 75% TV-L E13 employment or a roughly equivalent scholarship; confirm duration, duties and actual pay in the offer. Optional student enrolment incurs a semester fee. No external/self-funded route is offered.', faq],
      ['Placement evidence', 'MGSE reports academic destinations including Oxford, Toulouse, Stockholm, Leuven and Mannheim, and policy destinations including ECB, IMF, Bank of England, Bundesbank and ministries. Private-sector placements are also reported, without a comparable sector rate.', 'https://www.econ.lmu.de/en/faculty/mgse/'],
      ['Ranking', 'QS Economics & Econometrics 2026: #47 worldwide, #4 EU and #1 Germany, according to LMU’s April 2026 announcement.', 'https://www.econ.lmu.de/en/latest-news/news/econm-in-the-latest-edition-of-the-qs-world-university-rankings-by-subject-7c9efd85.html'],
      ['Still to confirm', 'The application portal is closed. January 31, 2027 remains a planning estimate based on the previous call, not a published deadline. Interview rounds, decision dates, acceptance deadline and any application fee are not confirmed.', guide]
    ];
    const docs = (a.docs || []).map(d => {
      let guidance, guidanceSource = guide;
      if (/statement of purpose/i.test(d.name) && bse) guidance = 'Maximum 1,000 words; ideally one page. Explain motivation, quantitative readiness, research preparation, programme fit and career goals with evidence. This route does not list a separate research proposal.';
      else if (/motivation/i.test(d.name) && !bse) { guidance = 'One page, in English. Explain motivation and research interests; possible research ideas may be included. A full research proposal is explicitly not required.'; guidanceSource = faq; }
      else if (/^CV\b/i.test(d.name)) guidance = 'Maximum two pages'+(bse ? '. Emphasize relevant education, research experience and quantitative skills.' : ', in English.');
      else if (/\bGRE\b/i.test(d.name)) { guidance = bse ? 'GRE is mandatory for the Economics PhD Track. Use the result from your scheduled GRE test.' : 'Mandatory GRE; send the official ETS report to code 1883. Quantitative: normally at least 80th percentile; typical successful applicants around/above 90th. All sections count. Screenshots are not accepted; GMAT cannot substitute. Confirm 2027 home-test policy.'; guidanceSource = bse ? source : faq; }
      else if (/English/i.test(d.name)) { guidance = bse ? 'Published thresholds: TOEFL 90, IELTS 6.5, Duolingo 120 or Cambridge 176. UPF permits an English-medium bachelor’s/master’s waiver; BSE’s general page mentions undergraduate study. Confirm a master’s-only exemption with admissions.' : 'TOEFL/IELTS or evidence of an English-taught master’s/native English exemption. Include the evidence rather than assuming exemption.'; }
      else if (/recommendation|referee/i.test(d.name)) guidance = bse ? 'Two academic referees. Enter their contact details; they upload signed letters directly. The application is incomplete until both arrive. Contact them early enough for January 15.' : 'Provide contact details for two academic referees who have agreed to recommend you. Follow the portal’s submission instructions.';
      else if (/passport/i.test(d.name)) guidance = 'Upload a legible passport copy.';
      else if (/degree|transcript/i.test(d.name)) guidance = bse ? 'Include undergraduate diploma and transcripts, plus postgraduate records where applicable. Provisional undergraduate records require a declaration of completion before entry. French diplomas/transcripts are accepted; consult the language rules for other documents.' : 'Include degree certificates and transcripts. Unfinished master’s: preliminary grades, with completion before the October start. English/German documents or certified translations; PDF preferred, each file below 50 MB.';
      else if (/Secondary/i.test(d.name)) guidance = 'Secondary-school certificate if available; English/German or a certified translation.';
      return guidance ? {...d,guidance,guidanceSource,guidanceCheckedAt:'2026-10-19'} : d;
    });
    return {...a, informationRevision:'2026-10-19-details', programmeFacts:facts.map(([title,text,url])=>({title,text,url})), docs,
      ...(bse ? {} : {qsRank:a.qsRank || '47', qsRankYear:2026}),
      funding:bse ? 'Year 1: €18,000 tuition; selective fee waivers/living scholarships. Later MRes/PhD funding common, not an unconditional offer.' : 'No tuition; 75% TV-L E13 contract or equivalent scholarship. Confirm offer duration/pay; enrolment fee may apply.',
      admissionProcess:bse ? '2027–28 applications open. Apply via BSE by January 15, 2027, including both references. UPF gives mid-March decisions. €100 non-refundable application fee. Interview rounds and offer-response deadline are not specified; follow the offer letter.' : 'Annual centralized online application for an October start. Current portal closed; 2027 call awaited. January 31 is provisional. No email applications; edits close at the deadline. Interview/decision/acceptance dates are unpublished. No full research proposal required.',
      admissionProcessSources:[...new Set((a.admissionProcessSources || '').split(/\s+/).filter(Boolean).concat(facts.map(f=>f[2]),guide))].join('\n'),admissionProcessCheckedAt:'2026-10-19'
    };
  }
  /* Brown University, added 17 December 2026 from official pages. Added once if no Brown entry exists. */
  const BROWN_FAQ = 'https://economics.brown.edu/academics/graduate/faqs';
  const BROWN_GRAD_FAQ = 'https://graduateschool.brown.edu/apply/application-faqs';
  const BROWN_PROGRAMME = 'https://graduateprograms.brown.edu/graduate-program/economics-phd';
  const BROWN_PLACEMENT = 'https://economics.brown.edu/academics/graduate/job-placement-results';
  function addBrown(apps) {
    if (!apps.length || apps.some(a => a.id === 'brown' || /brown university/i.test(a.school || ''))) return apps;
    const doc = (id, name, guidance, guidanceSource) => ({id:'brown_'+id, name, status:'missing', file:null, guidance, guidanceSource, guidanceCheckedAt:'2026-12-17'});
    return [...apps, {
      id:'brown', school:'Brown University', program:'PhD in Economics', status:'planned', priority:1,
      deadline:'2027-01-01', deadlineConfirmed:true, portalUrl:'https://apply.graduateschool.brown.edu/apply/', emailDomain:'brown.edu',
      fee:'', feeStatus:'unpaid', greRequirement:'required', qsRank:'', placeAcademic:4, placeIndustry:3, placeGov:3,
      funding:'Six years guaranteed for incoming economics PhD students, including summers: stipend, tuition remission, health-services fee, health and dental insurance. First year is a fellowship with no TA or RA duties. 2025–26 base stipend 52,198 US dollars over 12 months. Confirm the 2027 amount in the offer.',
      admissionProcess:'Fall entry only. Apply online by 1 January 2027 (Eastern Time), no late applications. Three letters of recommendation (the department advises against more), personal statement of 2–3 pages, transcripts, GRE General (Subject not used), TOEFL or IELTS unless your degree was taught in English (no Duolingo). Letters have no separate deadline but should arrive by 1 January. Decisions by mid-March, enrolment decision by mid-April, campus visit around 1 April. About 750 applications for a class of about 16. The department asks applicants not to contact faculty before applying.',
      admissionProcessSources:[BROWN_PROGRAMME, 'https://economics.brown.edu/academics/graduate/admissions-and-funding', BROWN_FAQ, BROWN_GRAD_FAQ, BROWN_PLACEMENT, 'https://graduateschool.brown.edu/financing-support/phd-funding/graduate-student-stipend-information'].join('\n'),
      admissionProcessCheckedAt:'2026-12-17', informationCheckedAt:'17 December 2026',
      notes:'Added 17 December 2026. Strong faculty fit, applying this round. Quant 167 (75th percentile) is below most admits (median 96th percentile, 90% above the 89th), so letters and fit must carry the file. Application fee not stated on any official page: check it in the portal.',
      programmeFacts:[
        {title:'Fall 2027 deadline', text:'1 January 2027, Eastern Time. No late applications.', url:BROWN_PROGRAMME},
        {title:'Admitted students’ GRE', text:'Quant median at the 96th percentile, 90% of admits above the 89th. About 750 applications for a class of about 16.', url:BROWN_FAQ},
        {title:'Academic placement · 4/5', text:'2022 to 2026, about 65 listed: assistant professors at Oxford, Warwick, CEMFI, Rice, UNSW, Monash, LMU and UCD, plus many postdocs. Score is our assessment.', url:BROWN_PLACEMENT},
        {title:'Industry placement · 3/5', text:'Amazon, Cornerstone, Analysis Group, Morgan Stanley. Score is our assessment.', url:BROWN_PLACEMENT},
        {title:'Government / IGO placement · 3/5', text:'World Bank, Inter-American Development Bank, Federal Reserve Board, OECD, Institute for Fiscal Studies, Central Bank of Ireland. Score is our assessment.', url:BROWN_PLACEMENT},
        {title:'RePEc Economics Departments · #14 worldwide', text:'November 2026 edition, all publications and all authors. All institutions: #26 (https://ideas.repec.org/top/top.inst.all.html). Research-output ranking, not a placement ranking.', url:'https://ideas.repec.org/top/top.econdept.html'}
      ],
      docs:[
        doc('application','Online application','Apply through the Graduate School portal by 1 January 2027, Eastern Time.',BROWN_PROGRAMME),
        doc('statement','Personal statement (2–3 pages)','2–3 pages. Check the portal prompt for any specific questions.',BROWN_GRAD_FAQ),
        doc('transcripts','Transcripts','Scanned copies at application. Official transcripts only if admitted.',BROWN_GRAD_FAQ),
        doc('letters','Recommendation letters (3)','Submitted online by the recommenders, not through Interfolio. At least two from faculty. Should speak to research ability. Extra letters are discouraged.',BROWN_FAQ),
        doc('gre','GRE General Test score (required)','Institution code 3094, department code 1801. The at-home test is accepted.',BROWN_FAQ),
        doc('english','TOEFL / IELTS','Required unless your degree was taught in English. Duolingo is not accepted.',BROWN_FAQ)
      ],
      lastEmail:null, createdAt:'2026-12-17'
    }];
  }
  root.correctBSE = correctBSE;
  root.addBrown = addBrown;
  if (typeof module !== 'undefined') module.exports = {correctBSE, addBrown};
})(globalThis);
