// SPDX-License-Identifier: GPL-3.0-or-later
// French phoneme-ID command; linked with pinned Piper phonemize and eSpeak NG.
#include <iostream>
#include <string>
#include <vector>
#include <map>
#include <espeak-ng/speak_lib.h>
#include "phonemize.hpp"
#include "phoneme_ids.hpp"
#include "json.hpp"
int main(int argc,char** argv){
 if(argc!=2){std::cerr<<"Expected one French sentence"<<std::endl;return 2;}
#ifdef __EMSCRIPTEN__
 const char* data="/espeak-ng-data";
#else
 const char* data=std::getenv("JOURNY_ESPEAK_DATA");if(!data)return 2;
#endif
 if(espeak_Initialize(AUDIO_OUTPUT_SYNCHRONOUS,0,data,0)<0)return 3;
 piper::eSpeakPhonemeConfig config;config.voice="fr-fr";
 piper::PhonemeIdConfig idsConfig;
 std::vector<std::vector<piper::Phoneme>> sentences;
 piper::phonemize_eSpeak(argv[1],config,sentences);
 std::vector<piper::PhonemeId> ids;
 std::map<piper::Phoneme,std::size_t> missing;
 for(auto& sentence:sentences)piper::phonemes_to_ids(sentence,idsConfig,ids,missing);
 espeak_Terminate();
 if(ids.empty()||!missing.empty())return 4;
 std::cout<<nlohmann::json(ids).dump()<<std::endl;return 0;
}
