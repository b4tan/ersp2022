import re
from base64 import b64encode
import fitz

def get_word_index_from_char_index(text, char_index):
    char_intervals = [(m.start(), m.end()-1) for m in re.finditer(r'\S+', text)]
    for index, interval in enumerate(char_intervals):
        if interval[0] <= char_index <= interval[1]:
            return index
    return None

def get_bbox_from_char_index(text, char_index, word_info):
    word_index = get_word_index_from_char_index(text, char_index)
    if word_index != None:
        if len(word_info) < word_index:
            return (0,0,0,0,"")
        else:
            return word_info[word_index][:5]
    else:
        # Find the nearest bbox
        offset = 1
        nearest = None
        while nearest == None:
            nearest = get_word_index_from_char_index(text, char_index + offset)
            if nearest != None:
                break
            nearest = get_word_index_from_char_index(text, char_index - offset)
            offset += 1
        if len(word_info) >= nearest:
            return word_info[nearest][:5]
        else:
            return (0,0,0,0,"")

def get_answer_bbox(pred_json, context, bbox_list, k=2):
    top_k_bbox = {}
    for i in range(k):
        offset = pred_json[i]['offsets']
        pred_offsets = [m.start() + offset[0] for m in re.finditer(r'\S+', pred_json[i]['text'])]
        top_k_bbox['top' + str(i)] = [get_bbox_from_char_index(context, ind, bbox_list) for ind in pred_offsets]
    #{'top0':[[x1,y1,x2,y2,'text'],...], 'top1':...}
    return top_k_bbox

def normalize_bbox(bbox, width, height):
    return [
        int(1000 * (bbox[0] / width)),
        int(1000 * (bbox[1] / height)),
        int(1000 * (bbox[2] / width)),
        int(1000 * (bbox[3] / height))
    ]


def highlight(pdf_bytes, answer_bbox):

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    answer_pages = answer_bbox

    for (question, top_k) in answer_bbox.items():
        for (k, bbox) in top_k.items():

            answer_pages[question][k] = {'text': "", 'page_num': -1}

            if len(bbox) != 0:

                #page[page1] = [bbox1,bbox2....]
                #put words that need to highlight into pages
                pages = {}
                for word_coord in bbox:
                    page_number = 0
                    x1 = word_coord[0]
                    y1 = word_coord[1]
                    x2 = word_coord[2]
                    y2 = word_coord[3]
                    word = word_coord[4]

                    while y2 > 0:
                        page = doc.load_page(page_number)
                        page_height = page.mediabox.y1
                        #word is in the next page
                        if y1 >= page_height:
                            y1 -= page_height
                            y2 -= page_height
                            page_number += 1
                            continue
                        else:
                            if page_number not in pages:
                                pages[page_number] = []
                            pages[page_number].append((x1,y1,x2,y2,word))

                            answer_pages[question][k]['text'] += f"{word} "
                            if answer_pages[question][k]['page_num'] == -1:
                                answer_pages[question][k]['page_num'] = page_number

                            break

                for every_page,answer in pages.items():
                    #highlight page by page
                    x1 = answer[0][0]
                    y1 = answer[0][1]
                    x2 = answer[-1][2]
                    y2 = answer[-1][3]
                    # print("-----------")
                    # print(answer[-1][4])

                    rect = fitz.Rect(x1,y1,x2,y2)
                    page = doc.load_page(every_page)

                    #FIXED: bad quads entry, caused by invalid rect, x1 > x2. because the answer is across multiple line.
                    #categorize words with the same y2 value into a list
                    answers_in_separate_lines = categorize_y2(answer)
                    for line in answers_in_separate_lines:
                        x1 = line[0][0]
                        y1 = line[0][1]
                        x2 = line[-1][2]
                        y2 = line[-1][3]
                        rect = fitz.Rect(x1,y1,x2,y2)
                        if x1 > x2:
                            continue
                        # print("this is the rect:" )
                        # print(rect)
                        highlight = page.add_highlight_annot(quads=[rect])
                        rgb = (255, 204, 128)

                        stroke = (rgb[0]/255,rgb[1]/255,rgb[2]/255)
                        highlight.set_colors(stroke=stroke) # light red color [1, 0.8, 0.8]
                        highlight.update()

    doc_bytes = b64encode(doc.tobytes()).decode('utf-8')
    doc.close()
    return doc_bytes, answer_pages

def categorize_y2(answer):
    separate_lines = {}
    for tuple in answer:
        y2_val = tuple[3]
        if y2_val in separate_lines:
            separate_lines[y2_val].append(tuple)
        else:
            separate_lines[y2_val] = [tuple]
    separate_lines = list(separate_lines.values())
    return separate_lines

