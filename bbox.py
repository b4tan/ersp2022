import re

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

